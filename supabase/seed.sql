-- BalisongTracker: Initial Seed Data

-- 1. Site Settings
INSERT INTO site_settings (key, value) VALUES
  ('new_account_posting_delay_days', '3'::jsonb),
  ('listing_expiry_days', '45'::jsonb),
  ('registration_enabled', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 2. Trick Categories
INSERT INTO trick_categories (key, name_en, name_vi, description_en, description_vi, sort_order) VALUES
  ('basic', 'Basic', 'Cơ bản', 'Foundational openings, closings, and simple passes every flipper starts with.', 'Các động tác mở, đóng và chuyển tay nền tảng dành cho người mới bắt đầu.', 1),
  ('intermediate', 'Intermediate', 'Trung cấp', 'Rollovers, fans, and smooth transitions that build flow and control.', 'Các kỹ thuật xoay (rollover), quạt (fan) và chuyển tiếp mượt mà giúp xây dựng flow và khả năng kiểm soát.', 2),
  ('advanced', 'Advanced', 'Nâng cao', 'Complex aerials, chaplins, ladders, and multi-rotation combinations.', 'Các kỹ thuật tung bắt (aerial), chaplin, ladder và chuỗi combo nhiều vòng phức tạp.', 3),
  ('tech', 'Tech', 'Kỹ thuật (Tech)', 'Technical, unconventional, and precision-focused manipulations and linkages.', 'Các kỹ thuật đòi hỏi độ chính xác cao, biến thể sáng tạo và liên kết động tác phức tạp.', 4)
ON CONFLICT (key) DO NOTHING;

-- 3. Starter Brands
INSERT INTO brands (name, slug, website_url) VALUES
  ('Squid Industries', 'squid-industries', 'https://www.squidindustries.co'),
  ('BaliPlus', 'baliplus', NULL),
  ('Armed Shark', 'armed-shark', NULL)
ON CONFLICT (slug) DO NOTHING;

-- 4. Placeholder Balisongs (3 placeholders — do NOT treat as real specs/prices)
INSERT INTO balisongs (brand_id, name, slug, handle_type, pivot_type, description_en, description_vi, official_store_url, source_credit_text, is_clone, is_placeholder, status)
SELECT
  b.id,
  v.name,
  v.slug,
  v.handle_type::handle_type,
  v.pivot_type::pivot_type,
  v.desc_en,
  v.desc_vi,
  v.store_url,
  v.credit,
  v.is_clone,
  true,
  'published'::content_status
FROM (VALUES
  ('squid-industries', 'Placeholder Trainer A', 'placeholder-trainer-a', 'channel', NULL, 'Placeholder catalog entry. Replace with verified product details and official store link.', 'Mục danh mục mẫu. Hãy thay thế bằng thông tin sản phẩm và liên kết cửa hàng chính hãng đã xác minh.', 'https://www.squidindustries.co', 'Placeholder — Admin to update', false),
  ('baliplus', 'Placeholder Clone Model B', 'placeholder-clone-model-b', 'sandwich', NULL, 'Placeholder clone catalog entry. Replace with verified details and original model reference.', 'Mục danh mục clone mẫu. Hãy thay thế bằng thông tin đã xác minh và mẫu gốc tham chiếu.', NULL, 'Placeholder — Admin to update', true),
  ('armed-shark', 'Placeholder Trainer C', 'placeholder-trainer-c', 'channel', 'bushing', 'Placeholder catalog entry. Replace with verified product details and source credit.', 'Mục danh mục mẫu. Hãy thay thế bằng thông tin sản phẩm và nguồn ảnh đã xác minh.', NULL, 'Placeholder — Admin to update', true)
) AS v(brand_slug, name, slug, handle_type, pivot_type, desc_en, desc_vi, store_url, credit, is_clone)
JOIN brands b ON b.slug = v.brand_slug
ON CONFLICT (slug) DO NOTHING;

-- 5. Placeholder Tricks (5 per category = 20 placeholders)
INSERT INTO tricks (slug, name_en, name_vi, category, description_en, description_vi, sort_order, status) VALUES
  -- Basic (5)
  ('basic-open', 'Basic Open (Placeholder)', 'Mở cơ bản (Mẫu)', 'basic', 'Placeholder trick description. Replace with real tutorial notes.', 'Mô tả kỹ thuật mẫu. Hãy thay thế bằng hướng dẫn thực tế.', 1, 'published'),
  ('double-rollout', 'Double Rollout (Placeholder)', 'Double Rollout (Mẫu)', 'basic', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 2, 'published'),
  ('quick-draw', 'Quick Draw (Placeholder)', 'Quick Draw (Mẫu)', 'basic', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 3, 'published'),
  ('icepick-open', 'Icepick Open (Placeholder)', 'Mở kiểu Icepick (Mẫu)', 'basic', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 4, 'published'),
  ('twirl-basic', 'Basic Twirl (Placeholder)', 'Xoay cơ bản (Mẫu)', 'basic', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 5, 'published'),
  -- Intermediate (5)
  ('thumb-rollover', 'Thumb Rollover (Placeholder)', 'Thumb Rollover (Mẫu)', 'intermediate', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 1, 'published'),
  ('zen-rollover', 'Zen Rollover (Placeholder)', 'Zen Rollover (Mẫu)', 'intermediate', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 2, 'published'),
  ('y2k-rollover', 'Y2K Rollover (Placeholder)', 'Y2K Rollover (Mẫu)', 'intermediate', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 3, 'published'),
  ('basic-fan', 'Basic Fan (Placeholder)', 'Quạt cơ bản (Mẫu)', 'intermediate', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 4, 'published'),
  ('index-rollover', 'Index Rollover (Placeholder)', 'Index Rollover (Mẫu)', 'intermediate', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 5, 'published'),
  -- Advanced (5)
  ('helix', 'Helix (Placeholder)', 'Helix (Mẫu)', 'advanced', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 1, 'published'),
  ('behind-the-8-ball', 'Behind the 8-Ball (Placeholder)', 'Behind the 8-Ball (Mẫu)', 'advanced', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 2, 'published'),
  ('zero-g-chaplin', 'Zero-G Chaplin (Placeholder)', 'Zero-G Chaplin (Mẫu)', 'advanced', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 3, 'published'),
  ('helix-aerial', 'Helix Aerial (Placeholder)', 'Helix Aerial (Mẫu)', 'advanced', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 4, 'published'),
  ('blender', 'Blender (Placeholder)', 'Blender (Mẫu)', 'advanced', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 5, 'published'),
  -- Tech (5)
  ('choker-fan', 'Choker Fan (Placeholder)', 'Choker Fan (Mẫu)', 'tech', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 1, 'published'),
  ('giraffes', 'Giraffe (Placeholder)', 'Giraffe (Mẫu)', 'tech', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 2, 'published'),
  ('scissor', 'Scissor (Placeholder)', 'Scissor (Mẫu)', 'tech', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 3, 'published'),
  ('shortstop', 'Shortstop (Placeholder)', 'Shortstop (Mẫu)', 'tech', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 4, 'published'),
  ('parabolic', 'Parabolic (Placeholder)', 'Parabolic (Mẫu)', 'tech', 'Placeholder trick description.', 'Mô tả kỹ thuật mẫu.', 5, 'published')
ON CONFLICT (slug) DO NOTHING;

-- 6. Static Pages (Beginner Guide + Legal & Trust Pages)
INSERT INTO static_pages (slug, title_en, title_vi, content_en, content_vi) VALUES
(
  'guide',
  'Beginner Guide: Start Here',
  'Hướng dẫn cho người mới: Bắt đầu tại đây',
  E'## Welcome to Balisong Flipping\n\nFlipping a balisong (butterfly knife) is a skill-based manipulation hobby. There are no scores or leaderboards here — progress at your own pace.\n\n### 1. Why Start With a Trainer\nA trainer has a dull, non-sharp blade (or a plastic/metal training insert). Starting with a trainer lets you build muscle memory safely without cuts, and trainers are legal in many places where live blades are restricted.\n\n### 2. How to Hold the Knife (Safe Handle vs. Bite Handle)\nEvery balisong has two handles:\n- **Safe Handle**: The handle on the spine (non-sharp) side of the blade. Hold this handle for basic openings.\n- **Bite Handle**: The handle on the edge (sharp) side of the blade. Even on a trainer, treat the bite handle with respect so you build safe habits.\n\n### 3. Safety Basics\n- Flip over a soft surface (bed, carpet, mat) when learning new tricks.\n- Keep enough space around you — especially away from pets, other people, and fragile items.\n- Never try to catch a falling live blade.\n\n### 4. Basic Care & Maintenance\n- Check pivot screws periodically; apply a small drop of threadlocker (like blue Loctite) if screws back out.\n- Clean pivots and apply a tiny drop of lube (knife oil) when action feels gritty.\n- Wipe down handles after long sessions.',
  E'## Chào mừng đến với Balisong Flipping\n\nFlipping balisong (dao bướm) là bộ môn kỹ năng tay thuần túy. Ở đây không có bảng xếp hạng hay thi đua — bạn chỉ cần tiến bộ theo nhịp độ của riêng mình.\n\n### 1. Vì sao nên bắt đầu bằng Trainer\nTrainer có lưỡi cùn không sắc bén (hoặc lưỡi tập bằng kim loại/nhựa). Tập với trainer giúp bạn xây dựng trí nhớ cơ bắp an toàn mà không lo bị đứt tay, đồng thời dễ mang theo và phù hợp quy định pháp luật ở nhiều nơi hơn.\n\n### 2. Cách cầm dao (Safe Handle và Bite Handle)\nMỗi cây balisong có 2 tay cầm:\n- **Safe Handle (Tay cầm an toàn)**: Nằm phía sống lưỡi (mặt không sắc). Luôn ưu tiên cầm tay này khi tập các động tác mở cơ bản.\n- **Bite Handle (Tay cầm lưỡi)**: Nằm phía cạnh sắc của lưỡi. Ngay cả khi dùng trainer, hãy tập thói quen tôn trọng bite handle để tránh hình thành thói quen nguy hiểm.\n\n### 3. Nguyên tắc an toàn cơ bản\n- Tập trên bề mặt mềm (nệm, thảm) khi học kỹ thuật mới.\n- Giữ khoảng cách an toàn với người xung quanh, thú cưng và đồ dễ vỡ.\n- Tuyệt đối không cố chụp một cây dao lưỡi thật đang rơi.\n\n### 4. Bảo dưỡng cơ bản\n- Kiểm tra ốc trục định kỳ; dùng một ít keo khóa ren (như Loctite xanh) nếu ốc dễ bị lỏng.\n- Vệ sinh trục xoay và tra một giọt dầu bôi trơn chuyên dụng khi cảm thấy kẹt.\n- Lau sạch tay cầm sau khi tập.'
),
(
  'terms',
  'Terms of Service',
  'Điều khoản dịch vụ',
  E'## Terms of Service\n\nBy accessing or using BalisongTracker, you confirm that you are at least 18 years old and agree to follow these Terms and our Community Rules.\n\n### 1. Platform Purpose\nBalisongTracker is a community hub for tracking flipping tricks, browsing balisong catalog references, and connecting buyers/sellers. We do not sell products directly and do not process payments.\n\n### 2. User Accounts\nYou are responsible for maintaining the security of your account and for all content you submit. Accounts found violating rules may be suspended or permanently banned.\n\n### 3. Content & Intellectual Property\nUser-submitted listings, reviews, and suggestions remain the responsibility of their authors. Catalog images and descriptions are for illustration only with credits to their original sources.',
  E'## Điều khoản dịch vụ\n\nKhi truy cập hoặc sử dụng BalisongTracker, bạn xác nhận rằng mình đã đủ 18 tuổi trở lên và đồng ý tuân thủ các Điều khoản này cùng Quy tắc cộng đồng.\n\n### 1. Mục đích nền tảng\nBalisongTracker là cộng đồng theo dõi kỹ thuật flipping, tham khảo danh mục balisong và kết nối người mua/người bán. Chúng tôi không trực tiếp bán hàng và không xử lý thanh toán.\n\n### 2. Tài khoản người dùng\nBạn chịu trách nhiệm bảo mật tài khoản và toàn bộ nội dung mình đăng tải. Tài khoản vi phạm quy định có thể bị tạm khóa hoặc khóa vĩnh viễn.\n\n### 3. Nội dung & Bản quyền\nBài đăng chợ, đánh giá và đề xuất kỹ thuật thuộc trách nhiệm của người đăng. Hình ảnh và mô tả trong danh mục chỉ mang tính minh họa kèm nguồn trích dẫn.'
),
(
  'privacy',
  'Privacy Policy',
  'Chính sách bảo mật',
  E'## Privacy Policy\n\nWe collect only the minimum data needed to operate your account: your email address (for authentication only, never shown publicly), display name, country, and optional profile preferences.\n\n- **No public email exposure**: Your email is never displayed on public profiles or listings.\n- **Search engine privacy**: This site sets `noindex, nofollow` and `Disallow: /` in `robots.txt`.\n- **Account deletion**: You can delete your account at any time from your account settings; your profile is anonymized while preserving transaction review integrity as "deleted user".',
  E'## Chính sách bảo mật\n\nChúng tôi chỉ thu thập dữ liệu tối thiểu để vận hành tài khoản: địa chỉ email (chỉ dùng để xác thực, không bao giờ hiển thị công khai), tên hiển thị, quốc gia và tùy chọn cá nhân.\n\n- **Không lộ email**: Email của bạn không bao giờ xuất hiện trên hồ sơ công khai hay bài đăng.\n- **Bảo mật tìm kiếm**: Trang web sử dụng `noindex, nofollow` và `Disallow: /` trong `robots.txt`.\n- **Xóa tài khoản**: Bạn có thể xóa tài khoản bất kỳ lúc nào trong trang tài khoản; hồ sơ sẽ được ẩn danh và các đánh giá giao dịch được giữ lại dưới tên "người dùng đã xóa".'
),
(
  'rules',
  'Community Rules',
  'Quy tắc cộng đồng',
  E'## Community Rules\n\n1. **18+ Only**: You must be 18 or older to register, post, or participate in the marketplace.\n2. **No Sales to Minors**: Buying, selling, or trading balisongs with minors is strictly prohibited.\n3. **No Prohibited Items**: Do not list illegal weapons, stolen goods, or items prohibited in your jurisdiction.\n4. **Honesty in Listings**: Clearly mark clones with the Clone flag and state the original model where applicable. Misrepresenting a clone as genuine results in an immediate ban.\n5. **Respectful Conduct**: No harassment, scams, fake reviews, or spam.',
  E'## Quy tắc cộng đồng\n\n1. **Chỉ dành cho người từ 18 tuổi**: Bạn phải từ 18 tuổi trở lên để đăng ký, đăng bài hoặc tham gia chợ.\n2. **Cấm giao dịch với người chưa thành niên**: Nghiêm cấm mua bán hoặc trao đổi balisong với người dưới 18 tuổi.\n3. **Cấm vật phẩm bị cấm**: Không đăng bán vũ khí trái phép, hàng trộm cắp hoặc vật phẩm bị cấm tại địa phương.\n4. **Trung thực khi đăng bài**: Bắt buộc đánh dấu cờ Clone nếu là hàng clone và ghi rõ mẫu gốc nếu có. Cố tình giả mạo hàng chính hãng sẽ bị khóa tài khoản ngay lập tức.\n5. **Tôn trọng lẫn nhau**: Cấm quấy rối, lừa đảo, đánh giá giả mạo hoặc spam.'
),
(
  'local-laws',
  'Local Law Warning',
  'Cảnh báo pháp luật địa phương',
  E'## Local Law Warning\n\nButterfly knives (balisongs) — including trainers in some regions — are regulated or restricted in many countries, states, and municipalities.\n\n**You are solely responsible for knowing and complying with all local, state, and national laws** regarding ownership, import, carrying, buying, selling, or shipping balisongs in your jurisdiction.',
  E'## Cảnh báo pháp luật địa phương\n\nDao bướm (balisong) — bao gồm cả trainer ở một số khu vực — bị quản lý hoặc hạn chế tại nhiều quốc gia và địa phương.\n\n**Bạn tự chịu hoàn toàn trách nhiệm tìm hiểu và tuân thủ mọi quy định pháp luật hiện hành** tại nơi cư trú về việc sở hữu, nhập khẩu, mang theo, mua bán hoặc vận chuyển balisong.'
),
(
  'disclaimer',
  'Transaction Disclaimer',
  'Miễn trừ trách nhiệm giao dịch',
  E'## Marketplace Transaction Disclaimer\n\nBalisongTracker only provides a bulletin board to connect buyers and sellers. We do **not** verify items, hold funds, offer escrow, or guarantee any transaction.\n\n- Always use protected payment methods (e.g., PayPal Goods & Services) when buying from strangers.\n- Request timestamped photos/videos before sending money.\n- Report suspicious listings or scam attempts immediately.',
  E'## Miễn trừ trách nhiệm giao dịch\n\nBalisongTracker chỉ là bảng tin kết nối người mua và người bán. Chúng tôi **không** kiểm định sản phẩm, không giữ tiền trung gian và không bảo lãnh cho bất kỳ giao dịch nào.\n\n- Luôn sử dụng phương thức thanh toán có bảo vệ người mua khi giao dịch với người lạ.\n- Yêu cầu ảnh/video kèm giấy ghi tên và ngày hiện tại (timestamp) trước khi chuyển tiền.\n- Báo cáo ngay các bài đăng đáng ngờ hoặc hành vi có dấu hiệu lừa đảo.'
),
(
  'takedown',
  'Content Takedown Policy',
  'Chính sách gỡ bỏ nội dung',
  E'## Content Takedown Policy\n\nProduct images and descriptions in the catalog are used strictly for community illustration with visible source credits.\n\nIf you are a brand, creator, or rights holder and want your image, video credit, or product information updated or removed, please submit the takedown form below or contact the site administrator. We commit to reviewing and removing requested content promptly.',
  E'## Chính sách gỡ bỏ nội dung\n\nHình ảnh và mô tả sản phẩm trong danh mục chỉ được sử dụng để minh họa cho cộng đồng kèm trích dẫn nguồn rõ ràng.\n\nNếu bạn là thương hiệu, tác giả hoặc chủ sở hữu bản quyền muốn cập nhật hoặc gỡ bỏ hình ảnh, video hoặc thông tin sản phẩm, vui lòng gửi biểu mẫu bên dưới hoặc liên hệ quản trị viên. Chúng tôi cam kết xem xét và gỡ bỏ nội dung theo yêu cầu trong thời gian sớm nhất.'
),
(
  'affiliate',
  'Affiliate Disclosure',
  'Công bố liên kết tiếp thị',
  E'## Affiliate Disclosure (Placeholder)\n\nSome outbound "View on official store" links may be standard non-affiliate links, or in the future may include affiliate parameters to help support server hosting costs. Any affiliate relationship will never influence catalog inclusion or pricing accuracy.',
  E'## Công bố liên kết tiếp thị (Mẫu)\n\nMột số liên kết "Xem trên cửa hàng chính hãng" là liên kết thông thường, hoặc trong tương lai có thể sử dụng liên kết tiếp thị (affiliate) nhằm hỗ trợ chi phí duy trì máy chủ. Điều này không bao giờ ảnh hưởng đến tính khách quan của danh mục.'
)
ON CONFLICT (slug) DO NOTHING;
