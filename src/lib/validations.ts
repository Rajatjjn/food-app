import { z } from "zod";
import { isSafeImageUrl, isValidIsoDate } from "./api-utils";

const phoneSchema = z
  .string()
  .trim()
  .min(10, "Please enter a valid 10-digit phone number")
  .max(20, "Phone number is too long")
  .refine((val) => {
    const digits = val.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }, "Please enter a valid phone number");

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine(isValidIsoDate, "Please provide a valid calendar date");

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isSafeImageUrl, "Image URL must use https:// or a relative path");

const pincodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter a valid 6-digit pincode");

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(254),
  password: z.string().min(6, "Password must be at least 6 characters").max(72),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(254),
  phone: phoneSchema,
  password: z.string().min(6, "Password must be at least 6 characters").max(72),
  role: z.enum(["CUSTOMER", "PROVIDER"]).default("CUSTOMER"),
});

export const providerOnboardingSchema = z.object({
  accountName: z.string().trim().min(2, "Chef/Owner name must be at least 2 characters").max(120).optional(),
  accountEmail: z.string().trim().email("Please enter a valid email address").max(254).optional(),
  accountPassword: z.string().min(6, "Password must be at least 6 characters").max(72).optional(),
  businessName: z.string().trim().min(3, "Business name must be at least 3 characters").max(120),
  businessType: z.enum(["HOME_COOK", "SMALL_TIFFIN", "MEAL_PROVIDER"]).default("HOME_COOK"),
  description: z.string().trim().min(20, "Please provide a detailed description (min 20 characters)").max(2000),
  contactPhone: phoneSchema,
  whatsappNumber: phoneSchema,
  city: z.string().trim().min(2, "City is required").max(80),
  locality: z.string().trim().min(2, "Locality is required").max(120),
  pincode: pincodeSchema,
  fullAddress: z.string().trim().max(500).optional(),
  deliveryRadiusKm: z.number().min(0.5).max(30).default(5.0),
  isVegetarianOnly: z.boolean().default(false),
  dietaryCategories: z.array(z.string().trim().min(1).max(30)).min(1, "Select at least one dietary category").max(10),
  operatesLunch: z.boolean().default(true),
  operatesDinner: z.boolean().default(true),
  lunchCutoffTime: z.string().regex(/^\d{2}:\d{2}$/).default("10:30"),
  dinnerCutoffTime: z.string().regex(/^\d{2}:\d{2}$/).default("18:30"),
  profileImage: safeImageUrlSchema.optional().or(z.literal("")),
  coverImage: safeImageUrlSchema.optional().or(z.literal("")),
});

export const menuSchema = z.object({
  date: dateStringSchema,
  mealType: z.enum(["LUNCH", "DINNER", "BREAKFAST", "SNACKS"]),
  title: z.string().trim().min(3, "Menu title is required").max(160),
  priceMinor: z.number().int("Price must be an integer in paise").min(1000, "Price must be at least ₹10 (1000 paise)").max(1000000),
  availableQuantity: z.number().int("Quantity must be a whole number").min(1, "Available quantity must be at least 1").max(10000),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "SOLD_OUT", "UNAVAILABLE"]).default("PUBLISHED"),
  cutoffTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  deliveryWindow: z.string().trim().max(60).optional(),
  dietaryTags: z.array(z.string().trim().min(1).max(30)).max(10).default(["VEG"]),
  allergenNotes: z.string().trim().max(500).optional(),
  customerNotes: z.string().trim().max(500).optional(),
  items: z.array(
    z.object({
      name: z.string().trim().min(1, "Item name is required").max(120),
      description: z.string().trim().max(300).optional(),
      category: z.string().trim().max(30).default("MAIN"),
      isVegetarian: z.boolean().default(true),
      isAvailable: z.boolean().default(true),
    })
  ).min(1, "At least one dish item is required").max(50),
});

export const menuCopySchema = z.object({
  action: z.literal("COPY_FROM_DATE"),
  sourceDate: dateStringSchema,
  targetDate: dateStringSchema,
  mealType: z.enum(["LUNCH", "DINNER", "BREAKFAST", "SNACKS"]),
});

export const menuUpdateSchema = z.object({
  menuId: z.string().uuid("Invalid menu ID"),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "SOLD_OUT", "UNAVAILABLE"]).optional(),
  availableQuantity: z.number().int().min(0).max(10000).optional(),
});

export const mealPlanSchema = z.object({
  name: z.string().trim().min(3, "Plan name is required").max(120),
  planType: z.enum(["SINGLE_MEAL", "WEEKLY", "MONTHLY_LUNCH", "MONTHLY_DINNER", "MONTHLY_BOTH", "CUSTOM"]),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(1500),
  priceMinor: z.number().int().min(1000, "Price is required").max(50000000),
  mealsCount: z.number().int().min(1, "Number of meals must be at least 1").max(365),
  serviceDaysPerWeek: z.number().int().min(1).max(7).default(6),
  dietaryCategories: z.array(z.string().trim().min(1).max(30)).max(10).default(["VEG"]),
  hasTrial: z.boolean().default(true),
  pauseRules: z.string().trim().max(500).optional(),
  cancellationPolicy: z.string().trim().max(500).optional(),
});

export const mealPlanUpdateSchema = z.object({
  planId: z.string().uuid("Invalid meal plan ID"),
  name: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(10).max(1500).optional(),
  priceMinor: z.number().int().min(1000).max(50000000).optional(),
  mealsCount: z.number().int().min(1).max(365).optional(),
  serviceDaysPerWeek: z.number().int().min(1).max(7).optional(),
  hasTrial: z.boolean().optional(),
  pauseRules: z.string().trim().max(500).optional().nullable(),
  cancellationPolicy: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const trialRequestSchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
  customerName: z.string().trim().min(2, "Name is required").max(120),
  customerPhone: phoneSchema,
  requestedDate: dateStringSchema,
  mealType: z.enum(["LUNCH", "DINNER"]),
  mealCount: z.number().int().min(1).max(10).default(1),
  deliveryLocality: z.string().trim().min(2, "Locality is required").max(120),
  deliveryAddress: z.string().trim().min(5, "Delivery address is required").max(500),
  dietaryPreference: z.enum(["VEG", "JAIN", "NON_VEG"]).default("VEG"),
  notes: z.string().trim().max(500).optional(),
});

export const trialUpdateSchema = z.object({
  trialId: z.string().uuid("Invalid trial ID"),
  status: z.enum(["PENDING", "ACCEPTED", "DECLINED", "CANCELLED", "COMPLETED"]),
  providerResponse: z.string().trim().max(1000).optional(),
});

export const enquirySchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
  customerName: z.string().trim().min(2, "Name is required").max(120),
  customerPhone: phoneSchema,
  customerEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Enquiry message must be at least 10 characters").max(2000),
});

export const enquiryUpdateSchema = z.object({
  enquiryId: z.string().uuid("Invalid enquiry ID"),
  status: z.enum(["PENDING", "RESPONDED", "CLOSED"]).default("RESPONDED"),
  providerResponse: z.string().trim().min(1, "Response cannot be empty").max(2000),
});

export const reviewSchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
  overallRating: z.number().int().min(1).max(5),
  tasteRating: z.number().int().min(1).max(5).default(5),
  quantityRating: z.number().int().min(1).max(5).default(5),
  packagingRating: z.number().int().min(1).max(5).default(5),
  punctualityRating: z.number().int().min(1).max(5).default(5),
  comment: z.string().trim().min(5, "Comment must be at least 5 characters").max(2000),
});

export const reviewUpdateSchema = z.object({
  reviewId: z.string().uuid("Invalid review ID"),
  providerReply: z.string().trim().min(1).max(1500).optional(),
  reportReason: z.string().trim().min(3).max(500).optional(),
});

export const orderCreateSchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
  menuId: z.string().uuid("Invalid menu ID").optional(),
  mealType: z.enum(["LUNCH", "DINNER", "BREAKFAST", "SNACKS"]).default("LUNCH"),
  deliveryDate: dateStringSchema,
  deliveryMethod: z.enum(["DIRECT_DELIVERY", "PICKUP"]).default("DIRECT_DELIVERY"),
  deliveryAddress: z.string().trim().min(5, "Address must be at least 5 characters").max(500),
  deliveryLocality: z.string().trim().min(2, "Locality is required").max(120),
  deliveryTimeWindow: z.string().trim().max(60).optional(),
  dietaryPreference: z.string().trim().max(50).default("REGULAR"),
  specialInstructions: z.string().trim().max(500).optional(),
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  contactPhone: phoneSchema,
  quantity: z.number().int().min(1).max(50).default(1),
  selectedItemIds: z.array(z.string().uuid()).min(1).max(50).optional(),
  items: z.array(
    z.object({
      id: z.string().uuid().optional(),
      name: z.string().trim().min(1).max(120),
      quantity: z.number().int().min(1).max(50).default(1),
      priceMinor: z.number().int().min(0).default(0),
      category: z.string().trim().max(30).optional(),
    })
  ).min(1, "At least one item is required").optional(),
});

export const orderStatusUpdateSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
  status: z.enum(["PENDING", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
  cancellationReason: z.string().trim().max(500).optional(),
});

export const subscriptionCreateSchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
  mealPlanId: z.string().uuid("Invalid meal plan ID"),
  startDate: dateStringSchema,
  mealType: z.enum(["LUNCH", "DINNER", "BOTH", "BREAKFAST", "SNACKS"]).default("LUNCH"),
  dietaryPreference: z.string().trim().max(50).default("REGULAR"),
  deliveryAddress: z.string().trim().min(5, "Delivery address is required").max(500),
  deliveryLocality: z.string().trim().min(2, "Delivery locality is required").max(120),
  deliveryTimeWindow: z.string().trim().max(60).optional(),
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  customerPhone: phoneSchema.optional(),
  contactPhone: phoneSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

export const subscriptionUpdateSchema = z.object({
  subscriptionId: z.string().uuid("Invalid subscription ID"),
  action: z.enum(["PAUSE", "RESUME", "CANCEL"]).optional(),
  status: z.enum(["PENDING", "ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional(),
  pausedUntil: dateStringSchema.optional(),
  pauseReason: z.string().trim().max(500).optional(),
});

export const adminProviderUpdateSchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]),
  verifiedBadge: z.boolean().optional(),
  fssaiNumber: z.string().trim().max(40).optional().nullable(),
  remarks: z.string().trim().max(1000).optional().nullable(),
});

export const adminUserUpdateSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  isActive: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

export const locationCreateSchema = z.object({
  city: z.string().trim().min(2, "City is required").max(80),
  locality: z.string().trim().min(2, "Locality is required").max(120),
  pincode: pincodeSchema,
  state: z.string().trim().min(2).max(80).optional(),
});

export const favouriteToggleSchema = z.object({
  providerId: z.string().uuid("Invalid provider ID"),
});

export const notificationUpdateSchema = z.object({
  notificationId: z.string().uuid("Invalid notification ID").optional(),
  markAllRead: z.boolean().optional(),
});

export const supportCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(254),
  phone: phoneSchema.optional().or(z.literal("")),
  subject: z.string().trim().min(3, "Subject is required").max(200),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(3000),
  category: z.enum(["ORDER", "PROVIDER", "QUALITY", "PAYMENT", "GENERAL"]).default("GENERAL"),
});

export const supportUpdateSchema = z.object({
  ticketId: z.string().uuid("Invalid ticket ID"),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  adminNotes: z.string().trim().max(2000).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
});

export const customerProfileUpdateSchema = z.object({
  preferredCity: z.string().trim().min(2).max(80).optional(),
  preferredLocality: z.string().trim().max(120).optional().nullable(),
  dietaryPreferences: z.union([z.array(z.string().trim().max(30)).max(10), z.string().max(300)]).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const providerProfileUpdateSchema = z.object({
  businessName: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  contactPhone: phoneSchema.optional(),
  whatsappNumber: phoneSchema.optional(),
  city: z.string().trim().min(2).max(80).optional(),
  locality: z.string().trim().min(2).max(120).optional(),
  pincode: pincodeSchema.optional(),
  fullAddress: z.string().trim().max(500).optional().nullable(),
  deliveryRadiusKm: z.number().min(0.5).max(30).optional(),
  deliveryFeeMinor: z.number().int().min(0).max(100000).optional(),
  serviceAreas: z
    .array(
      z.object({
        locality: z.string().trim().min(2).max(120),
        pincode: pincodeSchema.optional(),
        deliveryFeeMinor: z.number().int().min(0).max(100000).optional(),
      })
    )
    .max(50)
    .optional(),
});
