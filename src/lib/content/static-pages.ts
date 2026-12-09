import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StaticPage } from "@/types/database";

const FALLBACK_PAGES: Record<string, Omit<StaticPage, "updated_at">> = {
  guide: {
    slug: "guide",
    title_en: "Beginner Guide: Start Here",
    title_vi: "Hướng dẫn cho người mới: Bắt đầu tại đây",
    content_en: `## Welcome to Balisong Flipping

Flipping a balisong (butterfly knife) is a skill-based manipulation hobby. There are no scores or leaderboards here — progress at your own pace.

### 1. Why Start With a Trainer
A trainer has a dull, non-sharp blade (or a plastic/metal training insert). Starting with a trainer lets you build muscle memory safely without cuts, and trainers are legal in many places where live blades are restricted.

### 2. How to Hold the Knife (Safe Handle vs. Bite Handle)
Every balisong has two handles:
- **Safe Handle**: The handle on the spine (non-sharp) side of the blade. Hold this handle for basic openings.
- **Bite Handle**: The handle on the edge (sharp) side of the blade. Even on a trainer, treat the bite handle with respect so you build safe habits.

### 3. Safety Basics
- Flip over a soft surface (bed, carpet, mat) when learning new tricks.
- Keep enough space around you — especially away from pets, other people, and fragile items.
- Never try to catch a falling live blade.

### 4. Basic Care & Maintenance
- Check pivot screws periodically; apply a small drop of threadlocker (like blue Loctite) if screws back out.
- Clean pivots and apply a tiny drop of lube (knife oil) when action feels gritty.
- Wipe down handles after long sessions.`,
    content_vi: `## Chào mừng đến với Balisong Flipping

Flipping balisong (dao bướm) là bộ môn kỹ năng tay thuần túy. Ở đây không có bảng xếp hạng hay thi đua — bạn chỉ cần tiến bộ theo nhịp độ của riêng mình.

### 1. Vì sao nên bắt đầu bằng Trainer
Trainer có lưỡi cùn không sắc bén (hoặc lưỡi tập bằng kim loại/nhựa). Tập với trainer giúp bạn xây dựng trí nhớ cơ bắp an toàn mà không lo bị đứt tay, đồng thời phù hợp quy định pháp luật ở nhiều nơi hơn.

### 2. Cách cầm dao (Safe Handle và Bite Handle)
Mỗi cây balisong có 2 tay cầm:
- **Safe Handle (Tay cầm an toàn)**: Nằm phía sống lưỡi (mặt không sắc). Luôn ưu tiên cầm tay này khi tập các động tác mở cơ bản.
- **Bite Handle (Tay cầm lưỡi)**: Nằm phía cạnh sắc của lưỡi. Ngay cả khi dùng trainer, hãy tập thói quen tôn trọng bite handle để tránh hình thành thói quen nguy hiểm.

### 3. Nguyên tắc an toàn cơ bản
- Tập trên bề mặt mềm (nệm, thảm) khi học kỹ thuật mới.
- Giữ khoảng cách an toàn với người xung quanh, thú cưng và đồ dễ vỡ.
- Tuyệt đối không cố chụp một cây dao lưỡi thật đang rơi.

### 4. Bảo dưỡng cơ bản
- Kiểm tra ốc trục định kỳ; dùng một ít keo khóa ren (như Loctite xanh) nếu ốc dễ bị lỏng.
- Vệ sinh trục xoay và tra một giọt dầu bôi trơn chuyên dụng khi cảm thấy kẹt.
- Lau sạch tay cầm sau khi tập.`,
  },
  terms: {
    slug: "terms",
    title_en: "Terms of Service",
    title_vi: "Điều khoản dịch vụ",
    content_en: `## Terms of Service

By accessing or using BalisongTracker, you confirm that you are at least 18 years old and agree to follow these Terms and our Community Rules.

### 1. Platform Purpose
BalisongTracker is a community hub for tracking flipping tricks, browsing balisong catalog references, and connecting buyers/sellers. We do not sell products directly and do not process payments.

### 2. User Accounts
You are responsible for maintaining the security of your account and for all content you submit. Accounts found violating rules may be suspended or permanently banned.

### 3. Content & Intellectual Property
User-submitted listings, reviews, and suggestions remain the responsibility of their authors. Catalog images and descriptions are for illustration only with credits to their original sources.`,
    content_vi: `## Điều khoản dịch vụ

Khi truy cập hoặc sử dụng BalisongTracker, bạn xác nhận rằng mình đã đủ 18 tuổi trở lên và đồng ý tuân thủ các Điều khoản này cùng Quy tắc cộng đồng.

### 1. Mục đích nền tảng
BalisongTracker là cộng đồng theo dõi kỹ thuật flipping, tham khảo danh mục balisong và kết nối người mua/người bán. Chúng tôi không trực tiếp bán hàng và không xử lý thanh toán.

### 2. Tài khoản người dùng
Bạn chịu trách nhiệm bảo mật tài khoản và toàn bộ nội dung mình đăng tải. Tài khoản vi phạm quy định có thể bị tạm khóa hoặc khóa vĩnh viễn.

### 3. Nội dung & Bản quyền
Bài đăng chợ, đánh giá và đề xuất kỹ thuật thuộc trách nhiệm của người đăng. Hình ảnh và mô tả trong danh mục chỉ mang tính minh họa kèm nguồn trích dẫn.`,
  },
  privacy: {
    slug: "privacy",
    title_en: "Privacy Policy",
    title_vi: "Chính sách bảo mật",
    content_en: `## Privacy Policy

We collect only the minimum data needed to operate your account: your email address (for authentication only, never shown publicly), display name, country, and optional profile preferences.

- **No public email exposure**: Your email is never displayed on public profiles or listings.
- **Search engine privacy**: This site sets noindex, nofollow and Disallow: / in robots.txt.
- **Account deletion**: You can delete your account at any time from your account settings; your profile is anonymized while preserving transaction review integrity as "deleted user".`,
    content_vi: `## Chính sách bảo mật

Chúng tôi chỉ thu thập dữ liệu tối thiểu để vận hành tài khoản: địa chỉ email (chỉ dùng để xác thực, không bao giờ hiển thị công khai), tên hiển thị, quốc gia và tùy chọn cá nhân.

- **Không lộ email**: Email của bạn không bao giờ xuất hiện trên hồ sơ công khai hay bài đăng.
- **Bảo mật tìm kiếm**: Trang web sử dụng noindex, nofollow và Disallow: / trong robots.txt.
- **Xóa tài khoản**: Bạn có thể xóa tài khoản bất kỳ lúc nào trong trang tài khoản; hồ sơ sẽ được ẩn danh và các đánh giá giao dịch được giữ lại dưới tên "người dùng đã xóa".`,
  },
  rules: {
    slug: "rules",
    title_en: "Community Rules",
    title_vi: "Quy tắc cộng đồng",
    content_en: `## Community Rules

1. **18+ Only**: You must be 18 or older to register, post, or participate in the marketplace.
2. **No Sales to Minors**: Buying, selling, or trading balisongs with minors is strictly prohibited.
3. **No Prohibited Items**: Do not list illegal weapons, stolen goods, or items prohibited in your jurisdiction.
4. **Honesty in Listings**: Clearly mark clones with the Clone flag and state the original model where applicable. Misrepresenting a clone as genuine results in an immediate ban.
5. **Respectful Conduct**: No harassment, scams, fake reviews, or spam.`,
    content_vi: `## Quy tắc cộng đồng

1. **Chỉ dành cho người từ 18 tuổi**: Bạn phải từ 18 tuổi trở lên để đăng ký, đăng bài hoặc tham gia chợ.
2. **Cấm giao dịch với người chưa thành niên**: Nghiêm cấm mua bán hoặc trao đổi balisong với người dưới 18 tuổi.
3. **Cấm vật phẩm bị cấm**: Không đăng bán vũ khí trái phép, hàng trộm cắp hoặc vật phẩm bị cấm tại địa phương.
4. **Trung thực khi đăng bài**: Bắt buộc đánh dấu cờ Clone nếu là hàng clone và ghi rõ mẫu gốc nếu có. Cố tình giả mạo hàng chính hãng sẽ bị khóa tài khoản ngay lập tức.
5. **Tôn trọng lẫn nhau**: Cấm quấy rối, lừa đảo, đánh giá giả mạo hoặc spam.`,
  },
  "local-laws": {
    slug: "local-laws",
    title_en: "Local Law Warning",
    title_vi: "Cảnh báo pháp luật địa phương",
    content_en: `## Local Law Warning

Butterfly knives (balisongs) — including trainers in some regions — are regulated or restricted in many countries, states, and municipalities.

**You are solely responsible for knowing and complying with all local, state, and national laws** regarding ownership, import, carrying, buying, selling, or shipping balisongs in your jurisdiction.`,
    content_vi: `## Cảnh báo pháp luật địa phương

Dao bướm (balisong) — bao gồm cả trainer ở một số khu vực — bị quản lý hoặc hạn chế tại nhiều quốc gia và địa phương.

**Bạn tự chịu hoàn toàn trách nhiệm tìm hiểu và tuân thủ mọi quy định pháp luật hiện hành** tại nơi cư trú về việc sở hữu, nhập khẩu, mang theo, mua bán hoặc vận chuyển balisong.`,
  },
  disclaimer: {
    slug: "disclaimer",
    title_en: "Transaction Disclaimer",
    title_vi: "Miễn trừ trách nhiệm giao dịch",
    content_en: `## Marketplace Transaction Disclaimer

BalisongTracker only provides a bulletin board to connect buyers and sellers. We do **not** verify items, hold funds, offer escrow, or guarantee any transaction.

- Always use protected payment methods (e.g., PayPal Goods & Services) when buying from strangers.
- Request timestamped photos/videos before sending money.
- Report suspicious listings or scam attempts immediately.`,
    content_vi: `## Miễn trừ trách nhiệm giao dịch

BalisongTracker chỉ là bảng tin kết nối người mua và người bán. Chúng tôi **không** kiểm định sản phẩm, không giữ tiền trung gian và không bảo lãnh cho bất kỳ giao dịch nào.

- Luôn sử dụng phương thức thanh toán có bảo vệ người mua khi giao dịch với người lạ.
- Yêu cầu ảnh/video kèm giấy ghi tên và ngày hiện tại (timestamp) trước khi chuyển tiền.
- Báo cáo ngay các bài đăng đáng ngờ hoặc hành vi có dấu hiệu lừa đảo.`,
  },
  takedown: {
    slug: "takedown",
    title_en: "Content Takedown Policy",
    title_vi: "Chính sách gỡ bỏ nội dung",
    content_en: `## Content Takedown Policy

Product images and descriptions in the catalog are used strictly for community illustration with visible source credits.

If you are a brand, creator, or rights holder and want your image, video credit, or product information updated or removed, please submit the takedown form below or contact the site administrator. We commit to reviewing and removing requested content promptly.`,
    content_vi: `## Chính sách gỡ bỏ nội dung

Hình ảnh và mô tả sản phẩm trong danh mục chỉ được sử dụng để minh họa cho cộng đồng kèm trích dẫn nguồn rõ ràng.

Nếu bạn là thương hiệu, tác giả hoặc chủ sở hữu bản quyền muốn cập nhật hoặc gỡ bỏ hình ảnh, video hoặc thông tin sản phẩm, vui lòng gửi biểu mẫu bên dưới hoặc liên hệ quản trị viên. Chúng tôi cam kết xem xét và gỡ bỏ nội dung theo yêu cầu trong thời gian sớm nhất.`,
  },
  affiliate: {
    slug: "affiliate",
    title_en: "Affiliate Disclosure",
    title_vi: "Công bố liên kết tiếp thị",
    content_en: `## Affiliate Disclosure (Placeholder)

Some outbound "View on official store" links may be standard non-affiliate links, or in the future may include affiliate parameters to help support server hosting costs. Any affiliate relationship will never influence catalog inclusion or pricing accuracy.`,
    content_vi: `## Công bố liên kết tiếp thị (Mẫu)

Một số liên kết "Xem trên cửa hàng chính hãng" là liên kết thông thường, hoặc trong tương lai có thể sử dụng liên kết tiếp thị (affiliate) nhằm hỗ trợ chi phí duy trì máy chủ. Điều này không bao giờ ảnh hưởng đến tính khách quan của danh mục.`,
  },
};

export async function getStaticPage(slug: string): Promise<StaticPage | null> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data } = await supabase
      .from("static_pages")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (data) {
      return data as StaticPage;
    }
  }

  const fallback = FALLBACK_PAGES[slug];
  if (!fallback) return null;

  return {
    ...fallback,
    updated_at: new Date().toISOString(),
  };
}
