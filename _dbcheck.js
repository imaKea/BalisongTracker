const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1].trim();
const key = env.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/)[1].trim();

const tables = ['follows','blocks','mutes','community_posts','comments','posts_likes','post_likes','saved_posts','notification_preferences','badges','earned_badges','helpful_votes','community_contributions','reports','appeals'];

(async () => {
  for (const t of tables) {
    try {
      const res = await fetch(`${url}/rest/v1/${t}?select=*&limit=0`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      const body = await res.text();
      let msg = body.slice(0, 120).replace(/\s+/g, ' ');
      console.log(t.padEnd(24), res.status, msg);
    } catch (e) {
      console.log(t.padEnd(24), 'ERR', e.message);
    }
  }
})();
