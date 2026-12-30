import { NextRequest, NextResponse } from 'next/server';

function extractSpreadsheetId(url: string): string | null {
  const m = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : null;
}

function extractGid(url: string): string | null {
  const m = url.match(/[#&?]gid=(\d+)/);
  return m ? m[1] : null;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get('url') || '';
  const sheetName = searchParams.get('sheet') || '';
  const defaultGid = searchParams.get('defaultGid') || '';

  const id = extractSpreadsheetId(url);
  if (!id) {
    return NextResponse.json(
      { error: 'Link Google Sheet không hợp lệ.' },
      { status: 400 }
    );
  }

  const gid = extractGid(url) || defaultGid;
  const exportUrl = sheetName
    ? `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`
    : `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ''}`;

  try {
    const res = await fetch(exportUrl, {
      redirect: 'follow',
      cache: 'no-store',
    });

    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();

    if (
      !res.ok ||
      contentType.includes('text/html') ||
      text.trim().startsWith('<!DOCTYPE') ||
      text.trim().startsWith('<html')
    ) {
      return NextResponse.json(
        {
          error:
            'Không thể đọc Google Sheet do file đang để chế độ riêng tư. Vui lòng bật chia sẻ "Bất kỳ ai có đường liên kết (Xem)" hoặc tải file Excel về để import.',
        },
        { status: 403 }
      );
    }

    return new NextResponse(text, {
      status: 200,
      headers: { 'Content-Type': 'text/csv; charset=utf-8' },
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Lỗi kết nối Google Sheet: ${(err as Error).message}` },
      { status: 500 }
    );
  }
}
