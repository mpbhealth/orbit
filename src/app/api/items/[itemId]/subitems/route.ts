import { NextRequest, NextResponse } from "next/server";
import { getSubitems } from "@/lib/db/items";

export async function GET(request: NextRequest, props: { params: Promise<{ itemId: string }> }) {
  const params = await props.params;
  const { itemId } = params;

  try {
    const subitems = await getSubitems(itemId);
    return NextResponse.json({ subitems });
  } catch (error) {
    console.error("Error fetching subitems:", error);
    return NextResponse.json(
      { error: "Failed to fetch subitems" },
      { status: 500 }
    );
  }
}

