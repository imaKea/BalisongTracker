Điểm tổng: 6.8/10
Đồ án lớn, chạy được: npx tsc --noEmit sạch, npm test 30/30 pass. Nhưng nhiều quy tắc nghiệp vụ chỉ nằm ở route handler, trong khi RLS vẫn cho phép gọi thẳng REST API để lách. Ba lỗi làm mất điểm nặng nhất: xoá thông báo không có tác dụng, "phiên hiện tại" so sánh sai kiểu dữ liệu, và xoá tài khoản không xoá auth user.

Bảng điểm
Tiêu chí	Điểm	Lý do trừ
Chức năng, nghiệp vụ	2.2/3.0	Luồng chính có (đăng ký/đăng nhập/quên mật khẩu, trick, marketplace, community, admin). Mất điểm: xoá notification không chạy, sessions sai, xoá tài khoản nửa vời, rating/ review lách được qua REST
Kiến trúc	1.0/1.5	Tách lib/, validations/, api/ rõ. Trừ: nghiệp vụ nhúng thẳng trong route (marketplace 190 dòng, comments 200 dòng), admin client ghi DB rồi tự kiểm tra lại quyền thay vì để RLS làm
Chất lượng mã	1.0/1.5	Đặt tên tốt. Trừ: mã chết (remaining, count khai báo không dùng), logic so sánh session vô nghĩa, blockedIds() lặp 2 lần trong cùng file, _dbcheck.js rác ở gốc repo
Bảo mật	1.0/1.5	Có Zod, guard admin, RLS, không dangerouslySetInnerHTML, BBCode lọc scheme. Trừ: RLS review/post quá rộng, cột profile nhạy cảm không được trigger chặn, upload community chỉ tin file.type, rate limit theo x-forwarded-for
Dữ liệu	0.65/1.0	Schema tốt: enum, FK, unique index partial, check constraint. Trừ: không transaction cho luồng nhiều bước, rate limit không atomic, thiếu policy DELETE, xoá tài khoản để lại dữ liệu
Validate, lỗi, UX	0.7/1.0	Zod phủ rộng, có confirm dialog, trạng thái rỗng. Trừ: 44 chỗ trả error.message thô của DB ra client, lộ email đã tồn tại khi đăng ký
Test, cấu hình, README	0.3/0.5	6 file test, 30 case, chạy pass. Trừ: 100% unit test cho hàm thuần, không có test nào cho route/RLS/quyền; README nói "không có quên mật khẩu" trong khi LoginForm.tsx đã có
Không áp điểm trần: không có SQLi, không lưu mật khẩu thô, không lộ key trong mã (.env* đã gitignore), có test.

Lỗi
Nghiêm trọng
1. Xoá thông báo không có tác dụng. supabase/migrations/0002_rls_and_triggers.sql, bảng notifications chỉ có policy SELECT, UPDATE, INSERT. src/app/api/notifications/route.ts (DELETE) gọi .delete() bằng client user → RLS lọc hết, trả {ok:true} mà không xoá dòng nào. Hậu quả: người dùng bấm xoá, thông báo vẫn còn, không có lỗi. Sửa:

sql
Copy
CREATE POLICY "Users delete own notifications" ON notifications
  FOR DELETE USING (user_id = auth.uid());
2. RLS cho phép lách nghiệp vụ review. 0002_rls_and_triggers.sql, policy "Active users can create reviews" chỉ kiểm tra reviewer_id = auth.uid() AND is_active_user(). src/app/api/reviews/route.ts mới là nơi kiểm tra canLeaveReview(). Ai có anon key (công khai) gọi thẳng POST /rest/v1/reviews là tạo được review cho listing chưa mua, tự đặt reviewee_id tuỳ ý. Hậu quả: bom review 1 sao, phá uy tín người bán. Sửa: thêm điều kiện vào policy.

sql
Copy
CREATE POLICY "Buyers/sellers review only sold listings" ON reviews FOR INSERT
WITH CHECK (
  reviewer_id = auth.uid() AND is_active_user() AND EXISTS (
    SELECT 1 FROM listings l
    WHERE l.id = listing_id AND l.status = 'sold' AND l.buyer_confirmed
      AND l.buyer_id IS NOT NULL
      AND reviewer_id IN (l.seller_id, l.buyer_id)
      AND reviewee_id = CASE WHEN reviewer_id = l.seller_id THEN l.buyer_id ELSE l.seller_id END
  )
);
3. Xoá tài khoản không xoá tài khoản. src/app/api/account/delete/route.ts chỉ update profiles (set null + deleted_at). Không gọi admin.auth.admin.deleteUser, không xoá community_posts, comments, file trong bucket avatars/post-images. Email vẫn nằm trong auth.users. Hậu quả: cam kết xoá dữ liệu sai, vi phạm quyền xoá dữ liệu cá nhân. Sửa:

ts
Copy
await admin.storage.from("avatars").remove([`${user.id}/...`]); // liệt kê theo prefix
await admin.from("community_posts").delete().eq("author_id", user.id);
await admin.auth.admin.deleteUser(user.id); // cuối cùng, cascade profiles
Chỉ anonymize nếu muốn giữ review — nhưng phải nói rõ trong UI.

Lớn
4. "Phiên hiện tại" luôn sai. src/app/api/account/sessions/route.ts:45: current: s.id === currentSession?.access_token?.slice(-12). s.id là UUID session, access_token là JWT — hai kiểu khác nhau, không bao giờ bằng. Hậu quả: UI không đánh dấu được phiên đang dùng; nút "revoke current" ở DELETE so sánh sessionId với refresh_token, cũng sai. Sửa: xoá hẳn listSessions (supabase-js không có API này trong type công khai), hoặc dùng supabase.auth.getSession() và so session.id nếu có; nếu không có thì đừng hiển thị tính năng.

5. Rate limit không atomic và gọi RPC không tồn tại. src/lib/rate-limit.ts đọc count rồi ghi lại — hai request đồng thời cùng đọc một giá trị, cả hai đều lọt. src/app/api/notifications/route.ts:24 gọi supabase.rpc("check_rate_limit", ...), nhưng grep toàn bộ supabase/migrations/*.sql không có hàm này (chỉ có bảng rate_limits). RPC lỗi, kết quả rl không dùng → rate limit thông báo là mã chết. Sửa: một câu SQL nguyên tử.

sql
Copy
CREATE OR REPLACE FUNCTION bump_rate_limit(p_key text, p_limit int, p_window int)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE c int;
BEGIN
  INSERT INTO rate_limits(key, count, window_start) VALUES (p_key, 1, now())
  ON CONFLICT (key) DO UPDATE SET
    count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => p_window) THEN 1 ELSE rate_limits.count + 1 END,
    window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => p_window) THEN now() ELSE rate_limits.window_start END
  RETURNING count INTO c;
  RETURN c <= p_limit;
END $$;
6. Thành viên tự sửa được cột nhạy cảm. 0002_rls_and_triggers.sql, guard_profile_privileged_fields() chỉ chặn role, is_verified, is_banned, ban_reason, is_suspended, suspended_until. is_18_plus, accepted_terms_at, deleted_at không bị chặn. Một user gọi thẳng PATCH /rest/v1/profiles?id=eq.<uid> set is_18_plus=true, accepted_terms_at=now() là qua cổng onboarding mà không xác nhận 18+/điều khoản. Hậu quả: sai pháp lý, cổng điều khoản vô nghĩa. Sửa: thêm 3 cột vào danh sách chặn, hoặc thu hồi UPDATE trên các cột đó.

sql
Copy
REVOKE UPDATE (is_18_plus, accepted_terms_at, deleted_at, role) ON profiles FROM authenticated;
7. Upload ảnh community chỉ tin MIME khai báo. src/app/api/community/upload/route.ts: kiểm tra file.type và file.size, không đọc magic bytes. So sánh: src/app/api/account/avatar/route.ts dùng validateImageUpload() (sniff FF D8 FF, 89 50 4E 47...). Hậu quả: upload file polyglot/HTML đội lốt image/png; rủi ro phụ thuộc cấu hình bucket. Sửa: dùng lại validateImageUpload(file, Buffer.from(await file.arrayBuffer())).

8. Rate limit tin x-forwarded-for từ client. 5 chỗ: auth/register:22, auth/login:20, auth/password/update:23, contact/takedown:10, health:26. Header này do client gửi được; mỗi request đổi giá trị là reset bộ đếm → brute force login, spam đăng ký. Hậu quả: rate limit vô hiệu trên môi trường không ghi đè header. Sửa: chỉ tin IP do platform cấp, hoặc rate limit theo email + user id làm khoá chính (đã có nhưng phải giữ IP là lớp phụ).

9. PATCH post nhận status/visibility tuỳ ý. src/app/api/community/posts/route.ts (PATCH): if (body.status) patch.status = body.status; không validate enum. RLS "Users can update own posts" không giới hạn cột. Hậu quả: user tự đặt status lạ, hoặc tự đăng bài draft thành published, bỏ qua kiểm duyệt. Sửa: Zod.

ts
Copy
const patchSchema = z.object({
  id: z.string().uuid(), content: z.string().trim().min(1).max(5000),
  category: z.string().max(40).optional(),
  visibility: z.enum(["public","followers","private"]).optional(),
  status: z.enum(["published","draft"]).optional(),
});
Nhỏ
10. src/app/api/reviews/route.ts trả 409 alreadyReviewed cho mọi lỗi insert — kể cả lỗi FK/DB. Hậu quả: chẩn đoán sai. Sửa: chỉ map mã 23505.

11. 44 chỗ trả error.message thô (grep error.message trong src/app/api). Ví dụ community/posts, members/search, saved, follows. Hậu quả: lộ tên bảng/cột, thông tin nội bộ. Sửa: log server, trả mã lỗi chung.

12. _dbcheck.js ở gốc repo: script debug đọc .env.local, không thuộc sản phẩm. Xoá.

13. README mâu thuẫn mã: mục "Accounts & Passwords" nói không có quên mật khẩu, nhưng LoginForm.tsx có handleForgotPassword() và trang /[locale]/reset-password chạy được. Sửa README, không sửa mã.

14. Đăng ký trả 409 emailTaken (register route) → dò được email nào đã có tài khoản. Chấp nhận được với đồ án, nhưng phải biết.

15. rate-limit.ts trả remaining nhưng không nơi nào dùng; EXT/count khai báo thừa trong community/comments GET. Xoá.

Chức năng còn thiếu
Khách (chưa đăng nhập)

Bắt buộc: không có.
Nên có: trang marketplace/trick xem được (đã có), đăng ký + quên mật khẩu (đã có). Thiếu: trang điều khoản hiển thị đúng ngôn ngữ (đã có legal/[slug]).
Người dùng

Bắt buộc: xoá thông báo chạy đúng (lỗi 1); xoá tài khoản xoá thật (lỗi 3); đổi mật khẩu (đã có); xoá/sửa bài mình (đã có).
Nên có: xác nhận trước khi xoá tài khoản (có confirm-dialog nhưng route không yêu cầu mật khẩu — nên bắt nhập lại mật khẩu); lịch sử đăng nhập thật (lỗi 4); thông báo khi export xong.
Quản trị / kiểm duyệt

Bắt buộc: audit log cho thao tác xoá cứng (đã có), chặn mod xoá dữ liệu admin-only (đã có qua requireAdminOnly).
Nên có: hàng đợi report có phân trang + lọc theo trạng thái (cần kiểm tra UI AdminReportsClient), xem chi tiết before/after trong audit (lưu nhưng chưa thấy UI hiển thị), huỷ thao tác import (đã có undo).
Lộ trình sửa
Thêm policy DELETE cho notifications — +0.15 (chức năng, dữ liệu).
Siết RLS review + post + cột profile (lỗi 2, 6, 9) — +0.35 (bảo mật).
Xoá thật tài khoản, gồm Storage và auth user — +0.2 (chức năng, dữ liệu).
Viết bump_rate_limit() nguyên tử, dùng cho mọi route, bỏ RPC ma — +0.2 (dữ liệu, bảo mật).
Bỏ tính năng sessions hoặc làm đúng — +0.1 (chất lượng).
Dùng validateImageUpload cho upload community — +0.1 (bảo mật).
Map lỗi DB sang mã lỗi, xoá error.message thô — +0.2 (UX, bảo mật).
Thêm test cho route + RLS (dùng Supabase local hoặc mock): review eligibility, notification delete, rate limit — +0.3 (test).
Xoá mã chết, gộp blockedIds, sửa README — +0.15 (chất lượng, tài liệu).
Tách logic marketplace/community khỏi route sang lib/services — +0.2 (kiến trúc).
Tối đa lý thuyết sau sửa: ~8.2. Trần 8.0 chỉ mở khi mục 8 có test thật cho luồng chính.

10 câu hỏi vấn đáp
src/app/api/account/sessions/route.ts:45 so s.id với access_token.slice(-12). Hai giá trị đó là gì, và vì sao phép so sánh này luôn sai?
Bỏ route /api/reviews, gọi thẳng PostgREST bằng anon key. Điều gì ngăn tôi tạo review 1 sao cho một listing tôi chưa mua?
guard_profile_privileged_fields() bảo vệ cột nào, và cột nào còn hở? Nêu cách một user tự set is_18_plus mà không qua onboarding.
check_rate_limit được gọi ở notifications/route.ts:24. Hàm đó định nghĩa ở migration nào? Nếu không có thì điều gì xảy ra với biến rl?
rate-limit.ts đọc rồi ghi count. Mô tả chính xác hai request đồng thời vượt limit 5 vẫn lọt như thế nào.
POST /api/account/delete xoá gì và không xoá gì? Dữ liệu nào của người dùng vẫn còn sau khi gọi thành công?
Tại sao DELETE /api/notifications?id=... trả {ok:true} mà bảng không đổi? Policy nào thiếu?
community/upload và account/avatar kiểm tra file khác nhau ở đâu? Kẻ tấn công lợi dụng điểm khác đó thế nào?
x-forwarded-for được dùng làm khoá rate limit ở 5 route. Ai đặt header đó, và vì sao nó không đáng tin?
RLS community_posts cho author UPDATE toàn bộ cột. Nêu một cột author không được phép đổi nhưng hiện đổi được, và hậu quả.
Trả lời từng câu, tôi sẽ chấm đúng/sai và chỉ ra chỗ mã chứng minh.