export const PRESET_LABEL: Record<string, string> = {
  none: 'ไม่มีตัวหนังสือ', collage: 'คอลลาจชมพู', hookBox: 'กรอบข้อความ', typewriter: 'พิมพ์ทีละตัว', placeTag: 'ป้ายร้าน',
  lookLabel: 'ป้าย Look', stackLines: 'ซ้อนทีละบรรทัด', popupBox: 'กล่อง Pop-up', closingCard: 'การ์ดปิด 📍', bigWords: 'คำใหญ่เด้ง',
  searchBox: 'ช่องค้นหา', beforeAfter: 'Before / After', placeTitle: 'หัวข้อสถานที่', itemLabel: 'ป้ายชื่อ + แบรนด์', tipLabel: 'Tip / Day',
  priceFire: 'ราคา 🔥', serifTitle: 'Title serif',
  productTitle: 'ชื่อสินค้าตัวเส้นขอบ', caption: 'คำบรรยายเล็ก', lookWith: 'LOOK + ใส่คู่กับ', neonFrame: 'กรอบนีออน', buyChannels: 'ช่องทางซื้อ',
};

export const TRANSITION_LABEL: Record<string, string> = {
  cut: 'ตัดตรง (ไม่มี)', igPost: 'โพสต์ IG', phoneSwipe: 'ปัดจอมือถือ', tiktokScroll: 'เลื่อน TikTok', whiteFlash: 'แฟลชขาว',
  slidePush: 'สไลด์ดัน', pixelGlitch: 'กลิตช์', heartWipe: 'หัวใจกวาด', pipCursor: 'เมาส์คลิก',
};

/** Fonts that come with the app. */
export const BUILTIN_FONTS: { family: string; label: string }[] = [
  { family: 'Mali', label: 'Mali (กลม น่ารัก)' },
  { family: 'IBM Plex Sans Thai Looped', label: 'IBM Plex Thai (เรียบ)' },
  { family: 'Feem Serif', label: 'Serif (หรู)' },
];
