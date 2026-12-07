## Phase 4 – Front-End

| ID | Member | Tool (model) | Purpose | Files affected |
|----|--------|--------------|---------|----------------|
| C01 | Nadiah | Claude (Opus 5.5) | Planning AI use for Phase 4: workflow, evidence logging, fill-in-the-blank coding approach | — |
| C02 | Nadiah | Claude (Opus 5.5) | Registry Owner functions and screens, step by step (fill-in-the-blank) | src/AppContext.jsx, src/pages/owner/, src/components/owner/, src/index.css, index.html, src/pages/admin/AdminPage.jsx |
| C03 | Shahad | Claude (Opus 5.5) | Guest section functions and screens, routing, Git help | src/AppContext.jsx, src/main.jsx, src/App.jsx, src/pages/Placeholder.jsx, src/pages/guest/, src/components/guest/, public/favicon.svg, index.html |
| C04 | Elham | ChatGPT (GPT-6.1) | Work split; Admin functions, helpers, Admin page and CSS; connecting to shared data | src/AppContext.jsx, src/pages/admin/AdminPage.jsx, src/pages/admin/AdminPage.css, src/pages/admin/adminStore.js |
| C05 | Raghad | ChatGPT (GPT-6) | Milestone summary, GitHub setup, Account functions, theme, seed data, shared components, Account screens and routes (fill-in-the-blank) | src/AppContext.jsx, src/styles/theme.css, src/seedData.js, src/components/ (Badge, Toast, BottomSheet, Header), src/pages/Account/, src/App.jsx |
| C06 | Raghad | Claude (Opus 5.5) | Preparing the Phase 4 AI Declaration, the evidence ZIP (team-wide IDs, file renaming, README) and AI_USAGE.md | AI_USAGE.md (plus the AI Declaration and Evidence ZIP on Blackboard) |

Artifacts A01–A75 (AI output before our edits) are listed in the Phase 4 AI Declaration and submitted on Blackboard with the conversations. AI-assisted commits end with an `Assisted-by:` line.

No AI used: — (all four members used AI in this phase).
## Phase 5 – Back-End

| ID | Member | Tool (model) | Purpose | Files affected |
|----|--------|--------------|---------|----------------|
| C01 | Raghad | ChatGPT (GPT-6.2) | Backend and deployment work plan; fill-in-the-blank templates for accounts and the shared foundation (user model, Express app and server, password hashing, JWT, auth cookie, CSRF, validation, sign-up, login, logout, password reset, email service, admin seed, API client, auth session) and their tests | backend/src/models/User.js, backend/src/app.js, backend/src/server.js, backend/src/middleware/, backend/src/utils/, backend/src/controllers/ (accounts), backend/src/routes/authRoutes.js, backend/src/services/emailService.js, backend/scripts/, backend/test/, src/services/, .env.example |
| C02 | Nadiah | Claude (Opus 5.5) | Owner backend step by step (fill-in-the-blank templates), code review and debugging, merging and integration, repository review and fixes, cURL testing, owner API documentation and README, preparing the Phase 5 AI Declaration and Evidence ZIP | backend/src/models/ (Registry, Gift), backend/src/validators/ownerValidators.js, backend/src/controllers/ (registry, product), backend/src/routes/ (registry, product, occasionType), backend/src/middleware/requireOwner.js, backend/src/services/productPreview.js, backend/src/utils/deleteGiftAndRelated.js, backend/src/app.js, backend/scripts/seedOwner.js, backend/test/, backend/api-tests/curl/, src/services/ownerApi.js, src/pages/owner/, src/components/owner/, src/pages/admin/AdminPage.jsx, backend/src/admin/ (getAdminUserDetails, updateAdminUserStatus), README.md, AI_USAGE.md |
| C03 | Shahad | Claude (Opus 5.5) | Guest backend (models, helpers and gift status, validators, rate limits, controller and routes, reservation email, tests), guest API client, connecting the guest pages, AppContext cleanup, Postman collection (fill-in-the-blank) | backend/src/models/ (Reservation, Contribution, Note, Report), backend/src/utils/ (guestHelpers, giftStatus, guestEmails), backend/src/validators/guestValidators.js, backend/src/middleware/guestRateLimits.js, backend/src/controllers/guestController.js, backend/src/routes/guestRoutes.js, backend/test/, src/api/guestApi.js, src/pages/guest/, src/components/guest/, src/AppContext.jsx, backend/api-tests/postman/ |
| C04 | Elham | ChatGPT (GPT-6.1) | Work split; admin backend (stores, occasion types, users and suspension, reports and decisions, dashboard, admin access check, admin routes) and connecting the admin page, with tests | backend/src/admin/, backend/src/models/SupportedStore.js, backend/src/routes/adminRoutes.js, backend/src/server.js, backend/test/, src/pages/admin/AdminPage.jsx, backend/api-tests/curl/ |

Artifacts A01–A88 (A01–A33 Raghad, A34–A52 Nadiah, A53–A64 Shahad, A65–A88 Elham) are listed in the Phase 5 AI Declaration and submitted on Blackboard with the full conversations in the Phase 5 AI Evidence ZIP. Secrets were never pasted into AI tools; any connection strings in the conversations are placeholders or examples. AI-assisted commits end with an `Assisted-by:` line.

No AI used: — (all four members used AI in this phase).

## Phase 6 – Deployment

Live site: https://omnia-c79k.onrender.com

| ID | Member | Tool (model) | Purpose | Files affected |
|----|--------|--------------|---------|----------------|
| C01 | Raghad | ChatGPT (GPT-6.2) | Serving the React build from Express, setting up Brevo production email, and creating the video script | backend/src/app.js, .env.example |
| C02 | Nadiah | Claude (Opus 5.5) | Checking the registry-owner part of the video | — |
| C03 | Nadiah | Claude (Opus 5.5) | Updating the deployment documentation and AI usage declaration | README.md, AI_USAGE.md |
| C04 | Shahad | ChatGPT (GPT-5.6) | Writing the script for the guest part of the video | — |
| C05 | Elham | ChatGPT (GPT-6.1) | Deploying Omnia on Render and adding a mobile log-out menu to the admin page | src/pages/admin/AdminPage.jsx |

Artifacts A01–A05 are listed in the Phase 6 AI Declaration and submitted on Blackboard with the full conversations in the Phase 6 AI Evidence ZIP.

Real secret values are kept only in Render's Environment page, never in the repository, and were never pasted into AI tools. Atlas Network Access allows Render's outbound IP ranges.

No AI used: — (all four members used AI in this phase).