# Omnia — cURL API Testing Evidence

**Date:** December 5, 2026  
**Environment:** Local development (PowerShell, Express, MongoDB)

The following transcript was exported from the supplied terminal log. Original commands, responses, HTTP status codes, troubleshooting attempts and retests are preserved, except for redactions of passwords, the reset token and personal account information. Redacted commands are evidence, not a directly executable test script. The transcript includes the late `Start-Transcript` command; it did not record the earlier tests retroactively.

## Testing Summary

- **Project:** Omnia
- **Milestone:** Phase 5
- **Scope:** Accounts and Shared Backend Functionality
- **Testing Tool:** cURL (PowerShell)
- **Total Planned Test Cases:** 26
- **Passed:** 26 (including successful retests and the separately confirmed TC13 result)
- **Outstanding Failed API Test Cases:** 0

| Testing Category | Passed | Total |
|---|---:|---:|
| Registration | 5 | 5 |
| Login | 3 | 3 |
| Authentication and Authorization | 6 | 6 |
| Logout and Session Invalidation | 4 | 4 |
| Password Recovery and Reset | 7 | 7 |
| CSRF Protection | 1 | 1 |
| **Total** | **26** | **26** |

Initial connection, authentication, and endpoint errors were resolved through troubleshooting and successful retests. The backend health check also passed and is not included in the 26-case total.

**Evidence notes:** TC13 (administrator session verification) was confirmed separately by the tester; its standalone `/api/auth/me` response is not present in the transcript below. TC21 passed at the API level, and the successful password reset demonstrates that a valid token was obtained. Direct SMTP inbox delivery is not independently documented in this transcript. Token expiration by elapsed time and account lockout are outside the scope of this suite.

Sensitive information has been redacted for security purposes.

## Terminal output

```text
Change detected in 'C:\\Users\\hp\\Omnia\\backend\\node_modules\\whatwg-mimetype\\lib\\serializer.js'
Restarting 'src/server.js'
MongoDB connected successfully
Server running at http://localhost:5000
PS C:\Users\hp\Omnia\backend> cd C:\Users\hp\Omnia\backend
>> 
>> $base = "http://localhost:5000/api"
>> $ownerCookie = "$env:TEMP\omnia-owner-$([guid]::NewGuid()).txt"
>> $adminCookie = "$env:TEMP\omnia-admin-$([guid]::NewGuid()).txt"
>> 
>> $email = "curl.owner.$(Get-Date -Format yyyyMMddHHmmss)@example.com"
>> $password = "[REDACTED_PASSWORD]"
PS C:\Users\hp\Omnia\backend> curl.exe -sS -w '\nHTTP %{http_code}\n' "$base/health"
curl: (7) Failed to connect to localhost:5000 after 2 ms: Could not connect to server

HTTP 000
PS C:\Users\hp\Omnia\backend> curl.exe --version
curl 8.23.0 (Windows) libcurl/8.23.0 Schannel zlib/1.3.2 WinIDN WinLDAP
Release-Date: 2026-10-14
Protocols: dict file ftp ftps gopher gophers http https imap imaps ipfs ipns ldap ldaps mqtt mqtts pop3 pop3s smtp smtps telnet tftp ws wss
Features: alt-svc AsynchDNS HSTS HTTPS-proxy IDN IPv6 Kerberos Largefile libz SPNEGO SSL SSPI threadsafe Unicode UnixSockets
PS C:\Users\hp\Omnia\backend> cd C:\Users\hp\Omnia\backend
>> $base = "http://localhost:5000/api"
>> 
>> curl.exe -sS -w '\nHTTP %{http_code}\n' "$base/health"
{"server":"running","database":"connected"}
HTTP 200
PS C:\Users\hp\Omnia\backend> cd C:\Users\hp\Omnia\backend
>> 
>> $base = "http://localhost:5000/api"
>> $ownerCookie = "$env:TEMP\omnia-owner-$([guid]::NewGuid()).txt"
>> $adminCookie = "$env:TEMP\omnia-admin-$([guid]::NewGuid()).txt"
>> 
>> $email = "curl.owner.$(Get-Date -Format yyyyMMddHHmmss)@example.com"
>> $password = "[REDACTED_PASSWORD]"
PS C:\Users\hp\Omnia\backend> @{
>>     name = "Curl Test Owner"
>>     email = $email
>>     password = $password
>>     confirmPassword = $password
>> } | ConvertTo-Json -Compress | curl.exe -sS -c "$ownerCookie" -X POST "$base/auth/register" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":true,"data":{"user":{"id":"dbf76b29-6a32-4b86-996c-89994ef8edff","name":"Curl Test Owner","email":"curl.owner.20261205191002@example.com","role":"owner","status":"active","createdAt":"2026-12-05T16:10:13.573Z"}},"message":"Registration successful"}
HTTP 201
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$ownerCookie" "$base/auth/me" -w '\nHTTP %{http_code}\n'
{"success":true,"data":{"user":{"id":"dbf76b29-6a32-4b86-996c-89994ef8edff","name":"Curl Test Owner","email":"curl.owner.20261205191002@example.com","role":"owner","status":"active","createdAt":"2026-12-05T16:10:13.573Z"}},"message":"Current user retrieved"}
HTTP 200
PS C:\Users\hp\Omnia\backend> curl.exe -sS "$base/auth/me" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Login required"}
HTTP 401
PS C:\Users\hp\Omnia\backend> @{
>>     name = "Duplicate Owner"
>>     email = $email
>>     password = $password
>>     confirmPassword = $password
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/register" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Email already registered.","errors":{"email":"An account with this email already exists."}}
HTTP 409
PS C:\Users\hp\Omnia\backend> @{
>>     name = "Test Owner"
>>     email = "invalidemail"
>>     password = "[REDACTED_PASSWORD]"
>>     confirmPassword = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/register" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Validation failed","errors":{"email":"Please enter a valid email."}}
HTTP 400
PS C:\Users\hp\Omnia\backend> @{
>>     name = "Test Owner"
>>     email = "weak.password@example.com"
>>     password = "abc"
>>     confirmPassword = "abc"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/register" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Validation failed","errors":{"password":"Password must contain at least 8 characters."}}
HTTP 400
PS C:\Users\hp\Omnia\backend> @{
>>     name = "Test Owner"
>>     email = "mismatch@example.com"
>>     password = "[REDACTED_PASSWORD]"
>>     confirmPassword = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/register" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Validation failed","errors":{"confirmPassword":"Passwords do not match."}}
HTTP 400
PS C:\Users\hp\Omnia\backend> @{
>>     email = $email
>>     password = $password
>> } | ConvertTo-Json -Compress | curl.exe -sS -c "$ownerCookie" -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":true,"data":{"user":{"id":"dbf76b29-6a32-4b86-996c-89994ef8edff","name":"Curl Test Owner","email":"curl.owner.20261205191002@example.com","role":"owner","status":"active","createdAt":"2026-12-05T16:10:13.573Z"}},"message":"Login successful"}
HTTP 200
PS C:\Users\hp\Omnia\backend> @{
>>     email = $email
>>     password = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Email or password is incorrect."}
HTTP 401
PS C:\Users\hp\Omnia\backend> @{
>>     email = "unknown.$([guid]::NewGuid())@example.com"
>>     password = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Email or password is incorrect."}
HTTP 401
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$ownerCookie" "$base/admin/stats" -w '\nHTTP %{http_code}\n'
{"success":false,"message":"Admin access required"}
HTTP 403
PS C:\Users\hp\Omnia\backend> @{
>>     email = "omnia.admin2@example.com"
>>     password = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -c "$adminCookie" -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Email or password is incorrect."}
HTTP 401
PS C:\Users\hp\Omnia\backend> $adminEmail = Read-Host "omnia.admin@example.com"
>> $adminPassword = Read-Host "[REDACTED_PASSWORD]" -MaskInput
>> 
>> @{
>>     email = $adminEmail
>>     password = $adminPassword
>> } | ConvertTo-Json -Compress | curl.exe -sS -c "$adminCookie" -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
omnia.admin@example.com: [REDACTED_PASSWORD]
[REDACTED_PASSWORD] -MaskInput: 
PS C:\Users\hp\Omnia\backend> $adminEmail = Read-Host "Enter your admin email"
>> $adminPassword = Read-Host "Enter your admin password" -MaskInput
>> 
>> @{
>>     email = $adminEmail
>>     password = $adminPassword
>> } | ConvertTo-Json -Compress | curl.exe -sS -c "$adminCookie" -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
Enter your admin email: omnia.admin@example.com
Enter your admin password -MaskInput: [REDACTED_PASSWORD]
{"success":true,"data":{"user":{"id":"4687424c-169e-41b6-aa66-757719a69dfb","name":"Omnia Admin","email":"omnia.admin@example.com","role":"admin","status":"active","createdAt":"2026-12-05T14:42:16.526Z"}},"message":"Login successful"}
HTTP 200
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$adminCookie" "$base/admin/stats" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Route not found"}
HTTP 404
PS C:\Users\hp\Omnia\backend> cd C:\Users\hp\Omnia\backend
>> Get-Content src/routes/adminRoutes.js
import { Router } from "express";
import { requireAdmin } from "../admin/requireAdmin.js";
import { AdminUserQueryError } from "../admin/adminUserListQuery.js";
import { listAdminUsers } from "../admin/listAdminUsers.js";
import { getAdminUserDetails } from "../admin/getAdminUserDetails.js";
import { AdminUserStatusInputError } from "../admin/adminUserStatusInput.js";
import {
  AdminSuspensionError,
  updateAdminUserStatus,
} from "../admin/updateAdminUserStatus.js";
import { AdminReportFilterError, listAdminReports } from "../admin/listAdminReports.js";
import { getAdminReportDetails } from "../admin/getAdminReportDetails.js";
import { AdminReportDecisionInputError } from "../admin/adminReportDecisionInput.js";
import {
  AdminReportConflictError,
  decideAdminReport,
} from "../admin/decideAdminReport.js";
import { restoreAdminRegistry } from "../admin/restoreAdminRegistry.js";
import { AdminStoreInputError } from "../admin/adminStoreInput.js";
import { addAdminStore, AdminStoreConflictError } from "../admin/addAdminStore.js";
import SupportedStore from "../models/SupportedStore.js";
import { updateAdminStore } from "../admin/updateAdminStore.js";
import { AdminOccasionTypeInputError } from "../admin/adminOccasionTypeInput.js";
import {
  addAdminOccasionType,
  AdminOccasionTypeConflictError,
} from "../admin/addAdminOccasionType.js";
import OccasionType from "../models/OccasionType.js";
import { updateAdminOccasionType } from "../admin/updateAdminOccasionType.js";
import { getAdminDashboard } from "../admin/getAdminDashboard.js";


const adminRoutes = Router();

// Only active admins can access these routes.
adminRoutes.use(requireAdmin);
// Get dashboard counts and the three newest open reports.
adminRoutes.get("/dashboard", async (req, res, next) => {
  try {
    const dashboard = await getAdminDashboard();
    return res.json({ success: true, data: dashboard });
  } catch (error) {
    return next(error);
  }
});

// Get the list of users.
adminRoutes.get("/users", async (req, res, next) => {
  try {
    const users = await listAdminUsers(req.query);
    return res.json({ success: true, data: users });
  } catch (error) {
    if (error instanceof AdminUserQueryError) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  }
});

// Get details for one user.
adminRoutes.get("/users/:id", async (req, res) => {
  const user = await getAdminUserDetails(req.params.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found",
    });
  }

  return res.json({ success: true, data: user });
});

// Suspend or reactivate a user account.
adminRoutes.patch("/users/:id/status", async (req, res, next) => {
  try {
    const user = await updateAdminUserStatus(req.params.id, req.body);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.json({ success: true, data: user });
  } catch (error) {
    if (error instanceof AdminUserStatusInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminSuspensionError) {
      return res.status(403).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// List reports for the selected admin tab.
adminRoutes.get("/reports", async (req, res, next) => {
  try {
    const reports = await listAdminReports(req.query.filter);
    return res.json({ success: true, data: reports });
  } catch (error) {
    if (error instanceof AdminReportFilterError) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  }
});

// Get details for one report.
adminRoutes.get("/reports/:id", async (req, res, next) => {
  try {
    const report = await getAdminReportDetails(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    return res.json({ success: true, data: report });
  } catch (error) {
    return next(error);
  }
});

// Resolve or dismiss a report.
adminRoutes.patch("/reports/:id/decision", async (req, res, next) => {
  try {
    const report = await decideAdminReport(req.params.id, req.body, req.user.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    return res.json({ success: true, data: report });
  } catch (error) {
    if (error instanceof AdminReportDecisionInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminReportConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// Restore a hidden wishlist.
adminRoutes.patch("/registries/:id/restore", async (req, res, next) => {
  try {
    const registry = await restoreAdminRegistry(req.params.id);

    if (!registry) {
      return res.status(404).json({
        success: false,
        message: "Wishlist not found",
      });
    }

    return res.json({ success: true, data: registry });
  } catch (error) {
    return next(error);
  }
});

// List all supported stores for the admin settings page.
adminRoutes.get("/stores", async (req, res, next) => {
  try {
    const stores = await SupportedStore.find(
      {},
      { name: 1, domain: 1, isActive: 1 }
    )
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 })
      .lean();

    const data = stores.map((store) => ({
      id: store._id,
      name: store.name,
      domain: store.domain,
      isActive: store.isActive,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

// Add a supported store.
adminRoutes.post("/stores", async (req, res, next) => {
  try {
    const store = await addAdminStore(req.body);
    return res.status(201).json({ success: true, data: store });
  } catch (error) {
    if (error instanceof AdminStoreInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminStoreConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// Update a supported store or change its active status.
adminRoutes.patch("/stores/:id", async (req, res, next) => {
  try {
    const store = await updateAdminStore(req.params.id, req.body);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    return res.json({ success: true, data: store });
  } catch (error) {
    if (error instanceof AdminStoreInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminStoreConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// List occasion types with the number of wishlists using each type.
adminRoutes.get("/occasion-types", async (req, res, next) => {
  try {
    const registries = OccasionType.db.collection("registries");

    const [occasions, counts] = await Promise.all([
      OccasionType.find({}, { name: 1, isActive: 1 })
        .collation({ locale: "en", strength: 2 })
        .sort({ name: 1 })
        .lean(),
      registries.aggregate([
        { $group: { _id: "$occasionTypeId", count: { $sum: 1 } } },
      ]).toArray(),
    ]);

    const countsById = new Map(counts.map((item) => [item._id, item.count]));

    const data = occasions.map((occasion) => ({
      id: occasion._id,
      name: occasion.name,
      isActive: occasion.isActive,
      wishlistCount: countsById.get(occasion._id) ?? 0,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

// Add an occasion type.
adminRoutes.post("/occasion-types", async (req, res, next) => {
  try {
    const occasion = await addAdminOccasionType(req.body);
    return res.status(201).json({ success: true, data: occasion });
  } catch (error) {
    if (error instanceof AdminOccasionTypeInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminOccasionTypeConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// Rename an occasion type or change its active status.
adminRoutes.patch("/occasion-types/:id", async (req, res, next) => {
  try {
    const occasion = await updateAdminOccasionType(req.params.id, req.body);

    if (!occasion) {
      return res.status(404).json({
        success: false,
        message: "Occasion type not found",
      });
    }

    return res.json({ success: true, data: occasion });
  } catch (error) {
    if (error instanceof AdminOccasionTypeInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminOccasionTypeConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});



export default adminRoutes;
PS C:\Users\hp\Omnia\backend> Get-Content src/app.js | Select-String "admin"

import adminRoutes from "./routes/adminRoutes.js";
  app.use("/api/admin", requireAuth, csrfProtection, adminRoutes);


PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$adminCookie" "$base/admin/stats" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Route not found"}
HTTP 404
PS C:\Users\hp\Omnia\backend> cd C:\Users\hp\Omnia\backend
>> curl.exe -sS -b "$adminCookie" "$base/admin/dashboard" -w '\nHTTP %{http_code}\n'
{"success":true,"data":{"counts":{"users":11,"wishlists":7,"giftItems":10,"openReports":1,"activeStores":2,"activeOccasionTypes":5},"recentReports":[{"id":"92d52882-c43d-43e8-9074-694d6444247c","reportedContent":"Shahad Test Wishlist","type":"Wishlist","reason":"other","createdAt":"2026-12-05T15:44:05.703Z","status":"Open"}]}}
HTTP 200
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$ownerCookie" "$base/admin/dashboard" -w '\nHTTP %{http_code}\n'
{"success":false,"message":"Admin access required"}
HTTP 403
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$ownerCookie" -X POST "$base/auth/logout" -H "X-Omnia-CSRF: 1" -w '\nHTTP %{http_code}\n'
{"success":true,"data":null,"message":"Logout successful"}
HTTP 200
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$ownerCookie" "$base/auth/me" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Session expired. Please log in again."}
HTTP 401
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$adminCookie" -X POST "$base/auth/logout" -H "X-Omnia-CSRF: 1" -w '\nHTTP %{http_code}\n'
{"success":true,"data":null,"message":"Logout successful"}
HTTP 200
PS C:\Users\hp\Omnia\backend> curl.exe -sS -b "$adminCookie" "$base/auth/me" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Session expired. Please log in again."}
HTTP 401
PS C:\Users\hp\Omnia\backend> @{
>>     email = "invalidemail"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/forgot-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"Validation failed","errors":{"email":"Please enter a valid email."}}
HTTP 400
PS C:\Users\hp\Omnia\backend> @{
>>     email = "unknown.$([guid]::NewGuid())@example.com"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/forgot-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":true,"data":null,"message":"If an account exists with this email, a password reset link will be sent."}
HTTP 200
PS C:\Users\hp\Omnia\backend> $resetEmail = Read-Host "Enter your registered Gmail address"
>> 
>> @{
>>     email = $resetEmail
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/forgot-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
Enter your registered Gmail address: [REDACTED_PERSONAL_EMAIL]
{"success":true,"data":null,"message":"If an account exists with this email, a password reset link will be sent."}
HTTP 200
PS C:\Users\hp\Omnia\backend> @{
>>     token = "invalidtoken"
>>     password = "[REDACTED_PASSWORD]"
>>     confirmPassword = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/reset-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"This link has expired","errors":{"token":"This link has expired"}}
HTTP 400
PS C:\Users\hp\Omnia\backend> http://localhost:5173/reset-password?token=...
http://localhost:5173/reset-password?token=... : The term 
'http://localhost:5173/reset-password?token=...' is not recognized as the 
name of a cmdlet, function, script file, or operable program. Check the 
spelling of the name, or if a path was included, verify that the path is 
correct and try again.
At line:1 char:1
+ http://localhost:5173/reset-password?token=...
+ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : ObjectNotFound: (http://localhos...sword?to 
   ken=...:String) [], CommandNotFoundException
    + FullyQualifiedErrorId : CommandNotFoundException
 
PS C:\Users\hp\Omnia\backend> http://localhost:5173/reset-password?token=...
http://localhost:5173/reset-password?token=... : The term 
'http://localhost:5173/reset-password?token=...' is not recognized as the 
name of a cmdlet, function, script file, or operable program. Check the 
spelling of the name, or if a path was included, verify that the path is 
correct and try again.
At line:1 char:1
+ http://localhost:5173/reset-password?token=...
+ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : ObjectNotFound: (http://localhos...sword?to 
   ken=...:String) [], CommandNotFoundException
    + FullyQualifiedErrorId : CommandNotFoundException
 
PS C:\Users\hp\Omnia\backend> $resetToken = Read-Host "Paste your reset token"
Paste your reset token: 
PS C:\Users\hp\Omnia\backend> @{
>>     token = $resetToken
>>     password = "[REDACTED_PASSWORD]"
>>     confirmPassword = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/reset-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"This link has expired","errors":{"token":"This link has expired"}}
HTTP 400
PS C:\Users\hp\Omnia\backend> $resetToken = Read-Host "Paste your reset token"
Paste your reset token: [REDACTED_RESET_TOKEN]
PS C:\Users\hp\Omnia\backend> @{
>>     token = $resetToken
>>     password = "[REDACTED_PASSWORD]"
>>     confirmPassword = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/reset-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":true,"data":null,"message":"Password reset successful. Please log in with your new password."}
HTTP 200
PS C:\Users\hp\Omnia\backend> @{
>>     token = $resetToken
>>     password = "[REDACTED_PASSWORD]"
>>     confirmPassword = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/reset-password" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"This link has expired","errors":{"token":"This link has expired"}}
HTTP 400
PS C:\Users\hp\Omnia\backend> @{
>>     email = $resetEmail
>>     password = "[REDACTED_PASSWORD]"
>> } | ConvertTo-Json -Compress | curl.exe -sS -c "$ownerCookie" -X POST "$base/auth/login" -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":true,"data":{"user":{"id":"[REDACTED_PERSONAL_USER_ID]","name":"[REDACTED_PERSONAL_NAME]","email":"[REDACTED_PERSONAL_EMAIL]","role":"owner","status":"active","createdAt":"2026-12-05T15:51:32.119Z"}},"message":"Login successful"}
HTTP 200
PS C:\Users\hp\Omnia\backend> @{
>>     email = $email
>>     password = $password
>> } | ConvertTo-Json -Compress | curl.exe -sS -X POST "$base/auth/login" -H "Content-Type: application/json" --data-binary "@-" -w '\nHTTP %{http_code}\n'
{"success":false,"data":null,"message":"CSRF protection validation failed"}
HTTP 403
PS C:\Users\hp\Omnia\backend> cd C:\Users\hp\Omnia\backend
>> 
>> Start-Transcript -Path "$HOME\Omnia_Curl_Testing.md"
Transcript started, output file is C:\Users\hp\Omnia_Curl_Testing.md
PS C:\Users\hp\Omnia\backend>
```
