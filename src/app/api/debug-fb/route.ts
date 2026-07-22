import { NextResponse } from "next/server";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export async function GET() {
  const APP_ID = process.env.FACEBOOK_APP_ID;
  const APP_SECRET = process.env.FACEBOOK_APP_SECRET;
  const PAGE_ID = process.env.FACEBOOK_PAGE_ID;
  const PAGE_TOKEN = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;

  const results: Record<string, unknown> = {
    env: {
      APP_ID: APP_ID ? `${APP_ID.slice(0, 6)}...` : "MISSING",
      APP_SECRET: APP_SECRET ? `${APP_SECRET.slice(0, 6)}...` : "MISSING",
      PAGE_ID: PAGE_ID || "MISSING",
      PAGE_TOKEN: PAGE_TOKEN ? `${PAGE_TOKEN.slice(0, 20)}...` : "MISSING",
    },
  };

  // Step 1: App Token test
  try {
    const appTokenRes = await fetch(
      `https://graph.facebook.com/oauth/access_token?client_id=${APP_ID}&client_secret=${APP_SECRET}&grant_type=client_credentials`
    );
    const appTokenData = await appTokenRes.json();

    if (appTokenData.error || !appTokenData.access_token) {
      results.step1_app_token = { status: "FAILED", error: appTokenData.error };
      return NextResponse.json(results);
    }

    const appToken = appTokenData.access_token;
    results.step1_app_token = { status: "OK", token_preview: appToken.slice(0, 20) + "..." };

    // Step 2: Page Token test
    const pageTokenRes = await fetch(
      `${GRAPH_BASE}/${PAGE_ID}?fields=access_token,name,id&access_token=${appToken}`
    );
    const pageTokenData = await pageTokenRes.json();

    if (pageTokenData.error || !pageTokenData.access_token) {
      results.step2_page_token = {
        status: "FAILED",
        error: pageTokenData.error,
        raw: pageTokenData,
        hint: "App ko is Page ka access nahi hai. Meta Developer Console mein App ko Page se connect karo.",
      };
      return NextResponse.json(results);
    }

    results.step2_page_token = {
      status: "OK",
      page_name: pageTokenData.name,
      page_id: pageTokenData.id,
    };

    // Step 3: Test post (text only)
    const testPostRes = await fetch(`${GRAPH_BASE}/${PAGE_ID}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "🧪 Test post from debug route — delete me",
        access_token: pageTokenData.access_token,
      }),
    });
    const testPostData = await testPostRes.json();

    if (testPostData.error || !testPostData.id) {
      results.step3_test_post = {
        status: "FAILED",
        error: testPostData.error,
        raw: testPostData,
      };
    } else {
      results.step3_test_post = {
        status: "SUCCESS ✅",
        post_id: testPostData.id,
        message: "Post ho gaya Facebook pe! Ab delete kar lo manually.",
      };
    }

    // Step 4: Env PAGE_TOKEN test
    const envTokenRes = await fetch(
      `${GRAPH_BASE}/me?access_token=${PAGE_TOKEN}`
    );
    const envTokenData = await envTokenRes.json();
    results.step4_env_page_token = envTokenData.error
      ? { status: "EXPIRED ❌", error: envTokenData.error }
      : { status: "VALID ✅", name: envTokenData.name, id: envTokenData.id };

  } catch (err) {
    results.exception = err instanceof Error ? err.message : String(err);
  }

  return NextResponse.json(results, { status: 200 });
}