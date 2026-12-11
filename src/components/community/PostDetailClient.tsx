"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type ProfileMini = { display_name: string | null; username: string | null; avatar_url: string | null; is_verified?: boolean } | null;
type Post = { id: string; author_id: string; content: string; category: string; created_at: string; image_url?: string | null; profiles?: ProfileMini };
type Comment = { id: string; author_id: string; content: string; parent_id: string | null; created_at: string; profiles?: ProfileMini };

export function PostDetailClient({ post, initialComments, currentUserId }: { post: Post; initialComments: Comment[]; currentUserId: string | null }) {
  const t = useTranslations("common");
  const tp = useTranslations("postDetail");
  const tFeed = useTranslations("communityFeed");
  const locale = useLocale();
  const router = useRouter();
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [helpful, setHelpful] = useState(false);
  const [helpfulCount, setHelpfulCount] = useState(0);
  const [editingPost, setEditingPost] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editCommentContent, setEditCommentContent] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/community/likes?postId=${encodeURIComponent(post.id)}`)
      .then((r) => r.json())
      .then((d) => { if (typeof d?.count === "number") setLikeCount(d.count); if (typeof d?.liked === "boolean") setLiked(d.liked); })
      .catch(() => {});
  }, [post.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || !currentUserId) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/community/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId: post.id, content: content.trim(), parentId: replyTo || undefined }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error || "failed"); return; }
      if (data?.comment) setComments((prev) => [...prev, data.comment as Comment]);
      setContent(""); setReplyTo(null);
    } catch { setError("failed"); } finally { setBusy(false); }
  }

  async function toggleSave() {
    if (!currentUserId) return;
    const method = saved ? "DELETE" : "POST";
    const url = saved ? `/api/saved?postId=${encodeURIComponent(post.id)}` : "/api/saved";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: saved ? undefined : JSON.stringify({ postId: post.id }) });
    if (res.ok) { setSaved(!saved); setNotice(saved ? tp("removeSaved") : tp("saved")); }
  }

  async function toggleLike() {
    if (!currentUserId) return;
    const method = liked ? "DELETE" : "POST";
    const res = await fetch("/api/community/likes", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId: post.id }) });
    if (res.ok) { setLiked(!liked); setLikeCount((c) => c + (liked ? -1 : 1)); }
  }

  async function savePostEdit() {
    const res = await fetch("/api/community/posts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: post.id, content: editContent }) });
    if (res.ok) { setEditingPost(false); setNotice(tp("postUpdated")); router.refresh(); }
  }

  async function deletePost() {
    if (!window.confirm(tp("confirmDeletePost"))) return;
    const res = await fetch(`/api/community/posts?id=${encodeURIComponent(post.id)}`, { method: "DELETE" });
    if (res.ok) { setNotice(tp("postDeleted")); router.push(`/${locale}/community`); }
  }

  async function saveCommentEdit(id: string) {
    const res = await fetch("/api/community/comments", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, content: editCommentContent }) });
    if (res.ok) {
      setComments((p) => p.map((c) => c.id === id ? { ...c, content: editCommentContent } : c));
      setEditingComment(null);
    }
  }

  async function deleteComment(id: string) {
    if (!window.confirm(tp("confirmDeleteComment"))) return;
    const res = await fetch(`/api/community/comments?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) setComments((p) => p.filter((c) => c.id !== id));
  }

  async function reportComment(id: string) {
    const reason = window.prompt(tp("reportReason"));
    if (!reason) return;
    const res = await fetch("/api/moderation/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetType: "comment", targetId: id, reason }) });
    setNotice(res.ok ? tp("reportSubmitted") : tp("reportFailed"));
  }

  async function sharePost() {
    const url = `${window.location.origin}/community/${post.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: "BalisongTracker", url }); } catch {}
    } else {
      await navigator.clipboard.writeText(url);
      setNotice(tp("linkCopied"));
    }
  }

  async function reportPost() {
    if (!currentUserId) return;
    const reason = window.prompt(tp("reportReason"));
    if (!reason) return;
    const res = await fetch("/api/moderation/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetType: "post", targetId: post.id, reason }) });
    setNotice(res.ok ? tp("reportSubmitted") : tp("reportFailed"));
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {post.profiles?.avatar_url ? <img src={post.profiles.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" /> : <div className="h-10 w-10 rounded-full bg-surface-raised" />}
              <div>
                <Link href={`/u/${encodeURIComponent(post.profiles?.display_name || post.profiles?.username || "")}`} className="font-medium text-foreground hover:text-steel">{post.profiles?.display_name || post.profiles?.username || t("members.member")}</Link>
                <p className="text-xs text-muted-foreground">{new Date(post.created_at).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")} · {tFeed(post.category)}</p>
              </div>
            </div>
            {currentUserId ? (
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={liked ? "secondary" : "outline"} onClick={toggleLike}>{liked ? tp("liked") : tp("like")} ({likeCount})</Button>
                <Button type="button" size="sm" variant="outline" onClick={toggleSave}>{saved ? tp("saved") : tp("save")}</Button>
                <Button type="button" size="sm" variant="ghost" onClick={sharePost}>{tp("share")}</Button>
                <Button type="button" size="sm" variant="ghost" onClick={reportPost}>{tp("report")}</Button>
                {currentUserId === post.author_id ? (
                  <>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditingPost((v) => !v)}>{tp("edit")}</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={deletePost}>{tp("delete")}</Button>
                  </>
                ) : null}
              </div>
            ) : <p className="text-xs text-muted-foreground">{likeCount} {tp("like")}</p>}
          </div>
        </CardHeader>
        <CardContent>
          {editingPost ? (
            <div className="space-y-3">
              <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={4} />
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={savePostEdit}>{tp("save")}</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditingPost(false)}>{tp("cancel")}</Button>
              </div>
            </div>
          ) : (
            <>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{post.content}</p>
              {post.image_url ? <img src={post.image_url} alt="" className="mt-3 max-h-96 rounded-lg border border-outline" /> : null}
            </>
          )}
          {notice ? <p className="mt-3 text-xs text-steel">{notice}</p> : null}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-foreground">{tp("comments")}</h2>
        {comments.length === 0 ? <p className="text-sm text-muted-foreground">{tp("noComments")}</p> : (
          <div className="space-y-3">
            {comments.map((c) => (
              <div key={c.id} className="rounded-lg border border-outline bg-surface-raised p-3">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <Link href={`/u/${encodeURIComponent(c.profiles?.display_name || c.profiles?.username || "")}`} className="font-medium text-foreground hover:text-steel">{c.profiles?.display_name || c.profiles?.username || t("members.member")}</Link>
                  <span>{new Date(c.created_at).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}</span>
                  {c.parent_id ? <span>· reply</span> : null}
                </div>
                {editingComment === c.id ? (
                  <div className="space-y-2">
                    <Textarea value={editCommentContent} onChange={(e) => setEditCommentContent(e.target.value)} rows={2} />
                    <div className="flex gap-2">
                      <Button type="button" size="sm" onClick={() => saveCommentEdit(c.id)}>{tp("save")}</Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingComment(null)}>{tp("cancel")}</Button>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm text-foreground">{c.content}</p>
                )}
                {currentUserId && (
                  <div className="mt-2 flex gap-2">
                    {currentUserId === c.author_id ? (
                      <>
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => { setEditingComment(c.id); setEditCommentContent(c.content); }}>{tp("edit")}</button>
                        <button type="button" className="text-xs text-danger hover:underline" onClick={() => deleteComment(c.id)}>{tp("delete")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => { setReplyTo(c.id); setContent(`@${c.profiles?.display_name || c.profiles?.username || ""} `); }}>{tp("reply")}</button>
                        <button type="button" className="text-xs text-muted-foreground hover:underline" onClick={() => reportComment(c.id)}>{tp("report")}</button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-4 pt-4">
          {currentUserId ? (
            <div className="space-y-3">
            {replyTo ? (
              <div className="flex items-center justify-between rounded-lg bg-surface-raised px-3 py-2 text-xs">
                <span>{tp("replyingTo")}</span>
                <button type="button" onClick={() => { setReplyTo(null); setContent(""); }}>{tp("cancel")}</button>
              </div>
            ) : null}
            <form onSubmit={submit} className="space-y-3">
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder={tp("writeComment")} rows={3} maxLength={2000} />
              {error ? <p className="text-sm text-danger">{error}</p> : null}
              <Button type="submit" disabled={busy || !content.trim()}>{busy ? t("saving") : tp("send")}</Button>
            </form>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground"><Link href="/login" className="text-primary hover:underline" >{t("signIn")}</Link>  {tp("commentHint")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
