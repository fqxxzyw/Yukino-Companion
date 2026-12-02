import {all, run} from './db.js';
import {authenticate} from './session.js';
import {readProgress} from './progress.js';
import {maskEmail} from './validation.js';
import {fail, json} from './util.js';

function requireBlogDb(blogDb) {
  if (!blogDb) fail(503, 'blog_unavailable', '阅读数据暂时不可用，请稍后重试。');
  return blogDb;
}

async function readArchive(archiveDb, userId) {
  if (!archiveDb) return null;
  const [posts, revisions, stats] = await Promise.all([
    all(archiveDb, `SELECT id, substr(content,1,100) AS title, created_at AS createdAt
      FROM posts WHERE user_id=? AND status='published' ORDER BY created_at DESC LIMIT 8`, userId),
    all(archiveDb, `SELECT id, character_slug AS characterSlug, title, state, created_at AS createdAt
      FROM archive_revisions WHERE user_id=? ORDER BY created_at DESC LIMIT 8`, userId),
    all(archiveDb, `SELECT
      (SELECT count(*) FROM posts WHERE user_id=?1 AND status='published') AS postCount,
      (SELECT count(*) FROM archive_revisions WHERE user_id=?1 AND state='approved') AS revisionCount,
      (SELECT count(*) FROM member_login_days WHERE user_id=?1) AS loginDays`, userId),
  ]);
  return {posts,revisions,...stats[0]};
}

// Both databases use the account service's user id. Never turn a failed blog
// query into an empty list: an outage must not look like missing user data.
export async function profileHub({request, env, db, blogDb, now = Date.now()}) {
  const {user} = await authenticate(request, env, db, now);
  const blog = requireBlogDb(blogDb);
  const [progress, checkIns, bookmarks, likes, comments, archive] = await Promise.all([
    readProgress(db, user.id, now),
    all(db, 'SELECT business_date AS date, created_at AS createdAt FROM login_days WHERE user_id = ? ORDER BY business_date DESC LIMIT 30', user.id),
    all(blog, `SELECT b.post_slug AS slug, COALESCE(p.title, b.post_slug) AS title,
      COALESCE(p.category, '') AS category, b.created_at AS createdAt
      FROM bookmarks b LEFT JOIN posts p ON p.slug = b.post_slug
      WHERE b.user_id = ? ORDER BY b.created_at DESC`, user.id),
    all(blog, `SELECT l.post_slug AS slug, COALESCE(p.title, l.post_slug) AS title,
      COALESCE(p.category, '') AS category, l.created_at AS createdAt
      FROM post_likes l LEFT JOIN posts p ON p.slug = l.post_slug
      WHERE l.user_id = ? ORDER BY l.created_at DESC`, user.id),
    all(blog, `SELECT c.id, c.post_slug AS postSlug, COALESCE(p.title, c.post_slug) AS postTitle,
      c.content, c.created_at AS createdAt FROM comments c
      LEFT JOIN posts p ON p.slug = c.post_slug
      WHERE c.user_id = ? ORDER BY c.created_at DESC`, user.id),
    readArchive(env.ARCHIVE_DB, user.id).catch(error=>{
      console.error('archive profile unavailable',error instanceof Error?error.name:'unknown');
      return null;
    }),
  ]);
  return json({
    user: {id: user.id, nickname: user.nickname || '', email: maskEmail(user.email), createdAt: Number(user.created_at), loginDays: progress.loginDays},
    companion: {
      affection: progress.affection, loginDays: progress.loginDays,
      checkedInToday: progress.checkedInToday, skins: progress.skins,
      unlockedSkins: progress.skins.filter((skin) => skin.unlocked), checkIns,
    },
    reading: {bookmarks, likes, comments},
    archive,
    notes: [],
  });
}

export async function deleteOwnComment({request, env, db, blogDb, commentId, now = Date.now()}) {
  const {user} = await authenticate(request, env, db, now);
  const result = await run(requireBlogDb(blogDb), 'DELETE FROM comments WHERE id = ? AND user_id = ?', commentId, user.id);
  if (result.changes !== 1) fail(404, 'comment_not_found', '评论不存在或无法删除。');
  return json({ok: true});
}
