import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { menuCopySchema, menuSchema, menuUpdateSchema } from "@/lib/validations";
import { getBusinessDateString } from "@/lib/time";
import { handleAuthError, parsePagination } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER", "ADMIN"]);
    const searchParams = req.nextUrl.searchParams;
    const providerId = searchParams.get("providerId") || (user.providerProfile ? user.providerProfile.id : null);
    const date = searchParams.get("date");
    const { skip, limit } = parsePagination(searchParams, 50, 100);

    if (!providerId) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 404 });
    }

    if (user.role === "PROVIDER" && user.providerProfile?.id !== providerId) {
      return NextResponse.json({ error: "Forbidden: Cannot access another provider's menus" }, { status: 403 });
    }

    const whereClause: any = { providerId };
    if (date) {
      whereClause.date = date;
    }

    const menus = await prisma.menu.findMany({
      where: whereClause,
      skip,
      take: limit,
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: [{ date: "desc" }, { mealType: "asc" }],
    });

    return NextResponse.json({
      menus,
      todayDate: getBusinessDateString(0),
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch menus error:", error);
    return NextResponse.json({ error: "Failed to fetch menus" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER"]);
    if (!user.providerProfile) {
      return NextResponse.json({ error: "You must complete provider onboarding first." }, { status: 403 });
    }

    const body = await req.json();
    const todayDate = getBusinessDateString(0);

    if (body.action === "COPY_FROM_DATE") {
      const parsedCopy = menuCopySchema.safeParse(body);
      if (!parsedCopy.success) {
        return NextResponse.json({ error: parsedCopy.error.errors[0].message }, { status: 400 });
      }
      const { sourceDate, targetDate, mealType } = parsedCopy.data;
      if (targetDate < todayDate) {
        return NextResponse.json({ error: "Cannot copy a menu to a past date." }, { status: 400 });
      }

      const sourceMenu = await prisma.menu.findUnique({
        where: {
          providerId_date_mealType: {
            providerId: user.providerProfile.id,
            date: sourceDate,
            mealType,
          },
        },
        include: { items: true },
      });

      if (!sourceMenu) {
        return NextResponse.json({ error: "Source menu not found" }, { status: 404 });
      }

      const createdMenu = await prisma.menu.upsert({
        where: {
          providerId_date_mealType: {
            providerId: user.providerProfile.id,
            date: targetDate,
            mealType,
          },
        },
        update: {
          title: sourceMenu.title,
          priceMinor: sourceMenu.priceMinor,
          availableQuantity: sourceMenu.availableQuantity,
          status: "PUBLISHED",
          cutoffTime: sourceMenu.cutoffTime,
          deliveryWindow: sourceMenu.deliveryWindow,
          dietaryTags: sourceMenu.dietaryTags,
          allergenNotes: sourceMenu.allergenNotes,
          customerNotes: sourceMenu.customerNotes,
          items: {
            deleteMany: {},
            create: sourceMenu.items.map((item) => ({
              name: item.name,
              description: item.description,
              category: item.category,
              isAvailable: true,
              isVegetarian: item.isVegetarian,
              sortOrder: item.sortOrder,
            })),
          },
        },
        create: {
          providerId: user.providerProfile.id,
          date: targetDate,
          mealType,
          title: sourceMenu.title,
          priceMinor: sourceMenu.priceMinor,
          availableQuantity: sourceMenu.availableQuantity,
          status: "PUBLISHED",
          cutoffTime: sourceMenu.cutoffTime,
          deliveryWindow: sourceMenu.deliveryWindow,
          dietaryTags: sourceMenu.dietaryTags,
          allergenNotes: sourceMenu.allergenNotes,
          customerNotes: sourceMenu.customerNotes,
          items: {
            create: sourceMenu.items.map((item) => ({
              name: item.name,
              description: item.description,
              category: item.category,
              isAvailable: true,
              isVegetarian: item.isVegetarian,
              sortOrder: item.sortOrder,
            })),
          },
        },
        include: { items: true },
      });

      return NextResponse.json({
        success: true,
        menu: createdMenu,
        message: `Successfully copied menu to ${targetDate}!`,
      });
    }

    const parsed = menuSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const {
      date,
      mealType,
      title,
      priceMinor,
      availableQuantity,
      status,
      cutoffTime,
      deliveryWindow,
      dietaryTags,
      allergenNotes,
      customerNotes,
      items,
    } = parsed.data;

    if (date < todayDate) {
      return NextResponse.json({ error: "Cannot create or update a menu for a past date." }, { status: 400 });
    }

    const provider = await prisma.providerProfile.findUnique({
      where: { id: user.providerProfile.id },
      select: {
        lunchCutoffTime: true,
        dinnerCutoffTime: true,
        lunchDeliveryWindow: true,
        dinnerDeliveryWindow: true,
      },
    });

    const defaultCutoff =
      mealType === "LUNCH"
        ? provider?.lunchCutoffTime || "10:30"
        : provider?.dinnerCutoffTime || "18:30";
    const defaultWindow =
      mealType === "LUNCH"
        ? provider?.lunchDeliveryWindow || "12:15 - 13:45"
        : provider?.dinnerDeliveryWindow || "19:45 - 21:15";

    const menu = await prisma.menu.upsert({
      where: {
        providerId_date_mealType: {
          providerId: user.providerProfile.id,
          date,
          mealType,
        },
      },
      update: {
        title,
        priceMinor,
        availableQuantity,
        status,
        cutoffTime: cutoffTime || defaultCutoff,
        deliveryWindow: deliveryWindow || defaultWindow,
        dietaryTags: JSON.stringify(dietaryTags),
        allergenNotes,
        customerNotes,
        items: {
          deleteMany: {},
          create: items.map((it, idx) => ({
            name: it.name,
            description: it.description || "",
            category: it.category || "MAIN",
            isAvailable: it.isAvailable !== false,
            isVegetarian: it.isVegetarian !== false,
            sortOrder: idx + 1,
          })),
        },
      },
      create: {
        providerId: user.providerProfile.id,
        date,
        mealType,
        title,
        priceMinor,
        availableQuantity,
        status,
        cutoffTime: cutoffTime || defaultCutoff,
        deliveryWindow: deliveryWindow || defaultWindow,
        dietaryTags: JSON.stringify(dietaryTags),
        allergenNotes,
        customerNotes,
        items: {
          create: items.map((it, idx) => ({
            name: it.name,
            description: it.description || "",
            category: it.category || "MAIN",
            isAvailable: it.isAvailable !== false,
            isVegetarian: it.isVegetarian !== false,
            sortOrder: idx + 1,
          })),
        },
      },
      include: { items: true },
    });

    return NextResponse.json({
      success: true,
      menu,
      message: `Menu for ${mealType} on ${date} published successfully!`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Create menu error:", error);
    return NextResponse.json({ error: "Failed to save menu" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER"]);
    if (!user.providerProfile) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = menuUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { menuId, status, availableQuantity } = parsed.data;

    const existing = await prisma.menu.findUnique({
      where: { id: menuId },
    });

    if (!existing || existing.providerId !== user.providerProfile.id) {
      return NextResponse.json({ error: "Menu not found or unauthorized" }, { status: 404 });
    }

    const updateData: any = {};
    if (status) {
      updateData.status = status;
    }
    if (availableQuantity !== undefined) {
      updateData.availableQuantity = availableQuantity;
      if (availableQuantity === 0 && !status) {
        updateData.status = "SOLD_OUT";
      }
    }

    const updated = await prisma.menu.update({
      where: { id: menuId },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      menu: updated,
      message: `Menu status updated to ${updated.status}`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update menu error:", error);
    return NextResponse.json({ error: "Failed to update menu" }, { status: 500 });
  }
}
