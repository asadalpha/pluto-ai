import {
  auditGitHubRepo,
  auditLiveUrl,
  parseGitHubRepoSlug,
  renderAuditBadgeSvg,
  validatePublicHttpUrl,
} from "@pluto/audit/core";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTarget = (
    searchParams.get("target") ??
    searchParams.get("repo") ??
    searchParams.get("url") ??
    ""
  ).trim();

  if (!rawTarget || rawTarget.length > 500) {
    return new Response(
      renderAuditBadgeSvg("PLUTO AUDIT", "INVALID TARGET", "F"),
      {
        status: 400,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  try {
    const repoSlug = parseGitHubRepoSlug(rawTarget);
    if (repoSlug && !/^https?:\/\//i.test(rawTarget)) {
      const report = await auditGitHubRepo(repoSlug);
      return new Response(
        renderAuditBadgeSvg(
          "PLUTO AUDIT",
          `${report.grade} · ${report.score}/100`,
          report.grade
        ),
        {
          status: 200,
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=300, s-maxage=600",
          },
        }
      );
    }

    if (repoSlug && rawTarget.includes("github.com")) {
      const report = await auditGitHubRepo(repoSlug);
      return new Response(
        renderAuditBadgeSvg(
          "PLUTO AUDIT",
          `${report.grade} · ${report.score}/100`,
          report.grade
        ),
        {
          status: 200,
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=300, s-maxage=600",
          },
        }
      );
    }

    const urlCheck = validatePublicHttpUrl(rawTarget);
    if (!urlCheck.ok) {
      return new Response(
        renderAuditBadgeSvg("PLUTO AUDIT", "SSRF BLOCKED", "F"),
        {
          status: 400,
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const report = await auditLiveUrl(urlCheck.url.toString(), {
      timeoutMs: 5000,
    });
    return new Response(
      renderAuditBadgeSvg(
        "PLUTO AUDIT",
        `${report.grade} · ${report.score}/100`,
        report.grade
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=300, s-maxage=600",
        },
      }
    );
  } catch {
    return new Response(
      renderAuditBadgeSvg("PLUTO AUDIT", "UNAVAILABLE", "D"),
      {
        status: 502,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
