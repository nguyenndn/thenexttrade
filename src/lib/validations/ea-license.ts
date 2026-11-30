import { z } from "zod";
import { PlatformType } from "@prisma/client";

export const submitAccountSchema = z.object({
    broker: z.string().min(1, {
        message: "Please select a broker",
    }),
    accountNumber: z
        .string()
        .min(5, "Account number must be at least 5 characters")
        .max(20, "Account number is too long")
        .regex(/^\d+$/, "Account number must contain only digits"),
});

export const approveAccountSchema = z.object({
    expiryDate: z.date().optional(),
    note: z.string().max(500, "Note must be at most 500 characters").optional(),
    accountType: z.enum(["REAL", "DEMO"]).optional(),
});

export const rejectAccountSchema = z.object({
    reason: z
        .string()
        .min(1, "Please enter a reason for rejection")
        .max(500, "Reason must be at most 500 characters"),
});

export const adminCreateLicenseSchema = z.object({
    userEmail: z
        .string()
        .trim()
        .email("Please enter a valid user email address"),
    broker: z.string().min(1, "Please select a broker"),
    accountNumber: z
        .string()
        .trim()
        .min(4, "Account number must be at least 4 digits")
        .max(20, "Account number is too long")
        .regex(/^\d+$/, "Account number must contain only digits"),
    accountType: z.enum(["REAL", "DEMO"]).optional(),
    expiryDate: z.date().optional(),
    note: z.string().max(500, "Note must be at most 500 characters").optional(),
});

export const createEAProductSchema = z.object({
    name: z.string().min(1, "Product name is required"),
    slug: z.string().min(1, "Slug is required"),
    description: z.string().optional(),
    type: z.enum(["AUTO_TRADE", "SEMI_AUTO", "MANUAL_ASSIST", "INDICATOR"]),
    platform: z.nativeEnum(PlatformType),
    version: z.string().default("1.0.0"),
    changelog: z.string().optional(),
    isActive: z.boolean().default(true),
    isFree: z.boolean().optional(),
});

export const updateEAProductSchema = createEAProductSchema.partial();

export const uploadVersionSchema = z.object({
    version: z
        .string()
        .regex(
            /^\d+\.\d+(?:\.\d+)?$/,
            "Version must be in format x.y or x.y.z"
        ),
    changelog: z.string().optional(),
});
