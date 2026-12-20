from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak, Table, TableStyle, HRFlowable, Preformatted, KeepTogether

ROOT = Path(r"C:\Users\gowtham\Mipri-Nature")
OUT = ROOT / "output" / "pdf" / "mipri-nature-deployment-guide.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)

GREEN = colors.HexColor("#244D3B")
SAGE = colors.HexColor("#A5B59A")
IVORY = colors.HexColor("#FAF9F5")
BEIGE = colors.HexColor("#E9E1D3")
CHARCOAL = colors.HexColor("#292D28")
MUTED = colors.HexColor("#5B665B")
LINE = colors.HexColor("#D9DFD6")
CODE_BG = colors.HexColor("#F0F4EE")
PAGE_W, PAGE_H = A4

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=30, leading=35, textColor=GREEN, alignment=TA_LEFT, spaceAfter=12))
styles.add(ParagraphStyle(name="CoverSub", parent=styles["Normal"], fontSize=13, leading=20, textColor=MUTED, spaceAfter=16))
styles.add(ParagraphStyle(name="H1x", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=20, leading=24, textColor=GREEN, spaceBefore=6, spaceAfter=12))
styles.add(ParagraphStyle(name="H2x", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=13, leading=16, textColor=GREEN, spaceBefore=12, spaceAfter=7))
styles.add(ParagraphStyle(name="Bodyx", parent=styles["BodyText"], fontSize=9.4, leading=14.2, textColor=CHARCOAL, spaceAfter=7))
styles.add(ParagraphStyle(name="Smallx", parent=styles["BodyText"], fontSize=8, leading=11, textColor=MUTED, spaceAfter=5))
styles.add(ParagraphStyle(name="Bulletx", parent=styles["BodyText"], fontSize=9.2, leading=13.6, leftIndent=13, firstLineIndent=-8, bulletIndent=3, textColor=CHARCOAL, spaceAfter=4))
styles.add(ParagraphStyle(name="Callout", parent=styles["BodyText"], fontName="Helvetica-Bold", fontSize=9.3, leading=14, textColor=GREEN, backColor=BEIGE, borderColor=BEIGE, borderWidth=0.5, borderPadding=9, spaceBefore=6, spaceAfter=9))
styles.add(ParagraphStyle(name="CodeLabel", parent=styles["BodyText"], fontName="Helvetica-Bold", fontSize=8, leading=10, textColor=GREEN, spaceBefore=6, spaceAfter=3))

def P(text, style="Bodyx"):
    return Paragraph(text, styles[style])

def bullet(text):
    return Paragraph("- " + text, styles["Bulletx"])

def code(label, text):
    code_style = ParagraphStyle(name="Code", fontName="Courier", fontSize=7.2, leading=9.5, textColor=CHARCOAL, backColor=CODE_BG, borderColor=LINE, borderWidth=0.5, borderPadding=8, spaceAfter=8)
    return KeepTogether([P(label, "CodeLabel"), Preformatted(text.strip(), code_style)])

def table(data, widths):
    rows = [[P(str(cell), "Smallx") for cell in row] for row in data]
    for i, cell in enumerate(data[0]):
        rows[0][i] = Paragraph("<font color='#FFFFFF'><b>" + str(cell) + "</b></font>", styles["Smallx"])
    t = Table(rows, colWidths=widths, repeatRows=1, hAlign="LEFT")
    commands = [
        ("GRID", (0, 0), (-1, -1), 0.35, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("BACKGROUND", (0, 0), (-1, 0), GREEN),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
    ]
    for r in range(1, len(rows)):
        if r % 2 == 0:
            commands.append(("BACKGROUND", (0, r), (-1, r), colors.HexColor("#F7F9F5")))
    t.setStyle(TableStyle(commands))
    return t

def page_chrome(canvas, doc):
    canvas.saveState()
    if doc.page > 1:
        canvas.setFillColor(GREEN)
        canvas.rect(0, PAGE_H - 12 * mm, PAGE_W, 12 * mm, fill=1, stroke=0)
        canvas.setFillColor(colors.white)
        canvas.setFont("Helvetica-Bold", 8)
        canvas.drawString(18 * mm, PAGE_H - 8 * mm, "MIPRI NATURE")
        canvas.setFont("Helvetica", 7.5)
        canvas.drawRightString(PAGE_W - 18 * mm, PAGE_H - 8 * mm, "Deployment guide")
    canvas.setStrokeColor(LINE)
    canvas.line(18 * mm, 13 * mm, PAGE_W - 18 * mm, 13 * mm)
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 7.5)
    canvas.drawString(18 * mm, 8 * mm, "Vite frontend | Express backend | Vercel | Render | GitHub")
    canvas.drawRightString(PAGE_W - 18 * mm, 8 * mm, str(doc.page))
    canvas.restoreState()

frame = Frame(18 * mm, 18 * mm, PAGE_W - 36 * mm, PAGE_H - 38 * mm, leftPadding=0, bottomPadding=0, rightPadding=0, topPadding=0)
doc = BaseDocTemplate(str(OUT), pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm)
doc.addPageTemplates([PageTemplate(id="main", frames=frame, onPage=page_chrome)])
story = []

story += [Spacer(1, 24 * mm), P("MIPRI NATURE", "Smallx"), Spacer(1, 8 * mm), P("Full-stack deployment guide", "CoverTitle"), P("GitHub repository, Vercel frontend, Render backend and production verification", "CoverSub"), Spacer(1, 10 * mm), HRFlowable(width="100%", thickness=1, color=SAGE), Spacer(1, 12 * mm)]
story += [P("Repository profile", "H2x"), table([["Layer", "Current implementation"], ["Frontend", "React 19 + TypeScript + Vite, root package"], ["Backend", "Express 5 + TypeScript + Mongoose, backend/"], ["Database", "MongoDB Atlas in production"], ["Optional services", "Cloudinary, Razorpay, SMTP / Nodemailer"], ["Recommended hosting", "Vercel for frontend, Render Web Service for backend"]], [42 * mm, 125 * mm]), Spacer(1, 16 * mm), P("Prepared for Mipri Nature", "CoverSub"), P("20 December 2026", "Smallx"), PageBreak()]

story += [P("1. Deployment architecture", "H1x"), P("Use one GitHub repository as the source of truth. Deploy the root Vite application to Vercel and deploy the backend folder as a separate Render Web Service. MongoDB Atlas remains the data store; optional integrations are configured only on the backend."), table([["Component", "Location", "Deploy target", "Public URL"], ["Storefront and admin console", "Repository root", "Vercel", "https://your-store.vercel.app"], ["Express API", "backend/", "Render Web Service", "https://your-api.onrender.com"], ["Database", "MongoDB Atlas", "Managed database", "Private connection string"], ["Media", "Cloudinary", "Managed media service", "Cloudinary delivery URLs"], ["Payments", "Razorpay", "External provider", "Test or live mode"]], [36 * mm, 28 * mm, 34 * mm, 69 * mm]), P("Request flow", "H2x"), P("Browser -> Vercel storefront -> VITE_API_URL -> Render API -> MongoDB Atlas. Browser cookies are credentialed, so the Render FRONTEND_URL must exactly match the Vercel browser origin. Secrets must never be placed in Vite variables unless they are intentionally public.", "Callout"), P("Important current-state note", "H2x"), P("The project contains a full backend foundation and an admin console. The storefront still has local-first catalog data in parts of the UI, so deploy the backend and verify API hydration before treating the public catalog as fully API-driven."), PageBreak()]

story += [P("2. Prepare the GitHub repository", "H1x"), P("Create a private GitHub repository unless the project is intentionally public. Push the repository root so that both the Vite app and backend/ remain in the same commit history."), P("Before the first push", "H2x"), bullet("Confirm node_modules, dist, .env and backend/.env are ignored. The existing root and backend ignore files already cover these patterns."), bullet("Keep backend/.env.example committed as documentation. Never commit real MongoDB, JWT, Cloudinary, Razorpay or SMTP values."), bullet("Review the repository for accidentally tracked credentials before pushing."), bullet("Use a default branch named main and protect it after the first successful deployment."), code("PowerShell from the repository root", """git init
git add .
git commit -m "Initial Mipri Nature deployment baseline"
git branch -M main
git remote add origin https://github.com/<github-user>/<repo>.git
git push -u origin main"""), P("GitHub settings", "H2x"), bullet("Settings > Branches: protect main and require a passing build before merge."), bullet("Security: enable Dependabot alerts and secret scanning where available."), PageBreak()]

story += [P("3. Configure the frontend for Vercel", "H1x"), P("Vercel should build from the repository root. Vite embeds VITE_API_URL at build time, so every API URL change requires a new Vercel deployment."), P("Vercel project settings", "H2x"), table([["Setting", "Value"], ["Framework preset", "Vite"], ["Root directory", "./"], ["Install command", "npm ci"], ["Build command", "npm run build"], ["Output directory", "dist"], ["Node.js", "Use the current supported Node version; align local and CI versions"]], [50 * mm, 115 * mm]), P("Frontend environment variable", "H2x"), table([["Name", "Production value", "Visibility"], ["VITE_API_URL", "https://<render-service>.onrender.com/api", "Public build-time value; do not put secrets here"]], [42 * mm, 83 * mm, 40 * mm]), P("Vercel deployment steps", "H2x"), bullet("Open Vercel and choose Add New > Project."), bullet("Import the GitHub repository and select the main branch."), bullet("Set the project settings shown above."), bullet("Add VITE_API_URL under Production. Add Preview and Development values if you want separate environments."), bullet("Deploy, then record the final Vercel URL."), bullet("If using a custom domain, add it after the initial deployment and use that exact origin for backend CORS."), P("SPA routing", "H2x"), P("React Router routes such as /collections/beauty and /admin/* require Vercel history fallback behavior. If a direct refresh returns 404, add a vercel.json rewrite to /index.html and redeploy.", "Callout"), code("Optional vercel.json at the repository root", """{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}"""), PageBreak()]

story += [P("4. Deploy the backend to Render", "H1x"), P("Deploy backend/ as a Node Web Service. The backend already includes production-oriented scripts and a health endpoint at /api/health."), P("Render service settings", "H2x"), table([["Setting", "Value"], ["Service type", "Web Service"], ["Repository", "The same GitHub repository"], ["Root directory", "backend"], ["Runtime", "Node"], ["Build command", "npm ci && npm run build"], ["Start command", "npm start"], ["Health check path", "/api/health"], ["Node version", "20 or newer"]], [50 * mm, 115 * mm]), P("Required Render environment variables", "H2x"), table([["Variable", "Production value"], ["NODE_ENV", "production"], ["MONGODB_URI", "MongoDB Atlas connection string"], ["JWT_ACCESS_SECRET", "At least 32 random characters"], ["JWT_REFRESH_SECRET", "A different secret, at least 32 random characters"], ["FRONTEND_URL", "Exact Vercel origin, for example https://store.example.com"], ["PORT", "Leave unset unless Render requires an explicit value; the app supports PORT"]], [58 * mm, 107 * mm]), P("Optional Render environment variables", "H2x"), P("Configure only when the integration is ready: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM."), P("Render deployment steps", "H2x"), bullet("Create New > Web Service and connect the GitHub repository."), bullet("Set Root Directory to backend and apply the service settings above."), bullet("Add required variables in the Environment tab. Do not paste them into GitHub or Vercel."), bullet("Deploy and wait for the health check to pass."), bullet("Open https://<render-service>.onrender.com/api/health and confirm a successful response."), bullet("Copy the Render API URL into Vercel as VITE_API_URL, including /api, then redeploy Vercel."), PageBreak()]

story += [P("5. Configure MongoDB Atlas", "H1x"), P("Create a dedicated production database and user. MongoDB transactions used by the application require a replica set; MongoDB Atlas provides this by default."), P("Atlas checklist", "H2x"), bullet("Create a production cluster in the required region."), bullet("Create a database user with a strong password and only the permissions required by this app."), bullet("Add Render network access. The simplest setup is 0.0.0.0/0 with strong credentials; use restricted egress where your network policy supports it."), bullet("Copy the connection string and replace the placeholder database name."), bullet("Set the final value only in Render as MONGODB_URI."), bullet("Do not use a local MongoDB URI in production."), P("Seed data", "H2x"), P("The seed script is intended for development or an explicitly controlled first setup. Run it from a secure environment only after confirming the production database target.", "Callout"), code("Controlled seed command", """cd backend
npm ci
npm run seed"""), P("Admin account", "H2x"), P("Register a normal user through the app, then promote it from the backend service shell or a secure one-off job. Never accept an admin role from public registration."), code("Promotion command", "npm run promote-admin -- admin@example.com"), PageBreak()]

story += [P("6. CORS, cookies and frontend API wiring", "H1x"), P("The API client uses credentials: include, and the backend uses FRONTEND_URL for credentialed CORS. This makes the exact origin important."), table([["Check", "Correct value"], ["Frontend VITE_API_URL", "https://api-domain/api"], ["Backend FRONTEND_URL", "https://frontend-domain with no trailing slash or path"], ["Cookie behavior", "Use HTTPS in production and keep browser cookies enabled"], ["Do not use", "A wildcard CORS origin with credentialed cookies"], ["After changing VITE_API_URL", "Trigger a fresh Vercel build and deployment"]], [55 * mm, 110 * mm]), P("Common configuration mistakes", "H2x"), bullet("FRONTEND_URL is set to the Vercel preview URL while users visit the custom domain."), bullet("VITE_API_URL omits /api."), bullet("A trailing path is included in FRONTEND_URL instead of only the origin."), bullet("The frontend was rebuilt locally but the old Vercel deployment is still serving the previous value."), bullet("Render is sleeping on a free plan and the first request appears slow; verify the health endpoint after wake-up."), PageBreak()]

story += [P("7. Production verification checklist", "H1x"), P("Run this checklist after the first deploy and after any change to domains, environment variables, authentication or payments."), P("Build and service checks", "H2x"), bullet("Root: npm run lint"), bullet("Root: npm run build"), bullet("Backend: npm run typecheck"), bullet("Backend: npm run lint"), bullet("Backend: npm run build"), bullet("Backend: npm test with a reachable test MongoDB"), bullet("Render /api/health returns success and database connected"), bullet("Vercel deployment shows the production build"), P("Browser smoke test", "H2x"), bullet("Home page loads without console errors."), bullet("Direct refresh works on /collections/beauty and /admin."), bullet("Register, log in, refresh, log out and verify cookie-backed sessions."), bullet("Catalog loads from the intended source."), bullet("Add to cart, wishlist and checkout initiation behave as expected."), bullet("Admin login opens /admin and protected routes reject non-admin users."), bullet("Image upload works only after Cloudinary variables are configured."), bullet("Razorpay remains in test mode until live credentials and webhook URL are verified."), code("Health and local verification", """curl https://<render-service>.onrender.com/api/health

npm run lint
npm run build

cd backend
npm run typecheck
npm run lint
npm run build
npm test"""), PageBreak()]

story += [P("8. Custom domains and HTTPS", "H1x"), P("Add domains only after the default Vercel and Render URLs work. Keeping the default URLs available gives you a clean rollback target."), P("Recommended domain layout", "H2x"), table([["Purpose", "Example"], ["Storefront", "miprinature.com or www.miprinature.com"], ["API", "api.miprinature.com"], ["Admin", "Same storefront origin at /admin, protected by application auth"]], [50 * mm, 115 * mm]), P("DNS sequence", "H2x"), bullet("Add the custom domain to Vercel and complete its DNS verification."), bullet("Add the API custom domain to Render and complete its DNS verification."), bullet("Update FRONTEND_URL in Render to the final storefront origin."), bullet("Update VITE_API_URL in Vercel to the final API origin plus /api."), bullet("Redeploy both services and repeat the smoke test."), P("Payment webhooks", "H2x"), P("When Razorpay is moved to live mode, configure the webhook endpoint on the API custom domain and set RAZORPAY_WEBHOOK_SECRET in Render. Verify signature handling with a test event before accepting live orders."), P("9. Rollback and maintenance", "H1x"), bullet("Vercel: use the Deployments tab to promote the last known-good deployment."), bullet("Render: redeploy the previous successful commit or use the service deploy history."), bullet("GitHub: revert the offending commit in a new commit; do not rewrite main history for routine rollback."), bullet("Database: take a backup or snapshot before destructive migrations or catalog changes."), bullet("Secrets: rotate JWT, database, payment or SMTP credentials if they are ever exposed."), bullet("Keep a release note with the commit SHA, deployment URLs, migrations, environment changes and verification result."), PageBreak()]

story += [P("10. Go-live handoff", "H1x"), P("A deployment is ready to hand off when the following values are recorded in a secure team password manager and the public smoke test passes."), table([["Record", "Status / value"], ["GitHub repository URL", "________________________________________"], ["Vercel production URL", "________________________________________"], ["Render API URL", "________________________________________"], ["MongoDB Atlas cluster", "________________________________________"], ["Custom domains", "________________________________________"], ["Last verified commit", "________________________________________"], ["Verified by / date", "________________________________________"]], [60 * mm, 105 * mm]), Spacer(1, 10 * mm), P("Final release gate", "H2x"), bullet("No secrets are committed."), bullet("Frontend and backend deploy from the intended GitHub branch."), bullet("FRONTEND_URL and VITE_API_URL agree with the final domains."), bullet("Health, auth, admin, catalog, cart, wishlist and payment test flows are verified."), bullet("A rollback deployment is known and accessible."), Spacer(1, 10 * mm), P("Reference files in this repository", "H2x"), P("backend/RENDER-README.md, backend/README.md, backend/.env.example, package.json, backend/package.json and src/lib/api.ts.")]

doc.build(story)
print(OUT)

