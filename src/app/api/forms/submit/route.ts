import { NextRequest, NextResponse } from "next/server";
import { submitPublicForm } from "@/lib/db/forms";
import { headers } from "next/headers";

export async function POST(request: NextRequest) {
  try {
    const { formId, data, captchaToken, captchaAnswer } = await request.json();

    if (!formId || !data) {
      return NextResponse.json(
        { error: "Missing form ID or data" },
        { status: 400 }
      );
    }

    // Get client info
    const headersList = await headers();
    const ipAddress = headersList.get("x-forwarded-for") || 
                      headersList.get("x-real-ip") || 
                      "unknown";
    const userAgent = headersList.get("user-agent") || undefined;

    const result = await submitPublicForm(formId, data, ipAddress, userAgent, {
      token: captchaToken,
      answer: captchaAnswer,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      itemId: result.itemId,
    });
  } catch (error) {
    console.error("Form submission error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}




