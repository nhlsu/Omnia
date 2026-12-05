# Omnia Admin API Documentation

## Get dashboard data

`GET /api/admin/dashboard` returns dashboard data for an authenticated administrator. The local API base URL is `http://localhost:5000`.

### Test 1 — Request without a login session

Run in PowerShell:

```powershell
curl.exe -sS -w '\nHTTP status: %{http_code}\n' "http://localhost:5000/api/admin/dashboard"
```

Observed response status: `401 Unauthorized`

```json
{
  "success": false,
  "data": null,
  "message": "Login required"
}
```

**Result:** Passed. The endpoint rejected the request and did not expose dashboard data.

### Test 2 — Request with an administrator session

Run in PowerShell and enter the session cookie when prompted:

```powershell
$adminCookie = Read-Host "Paste the Cookie value" -AsSecureString
curl.exe -sS --max-time 10 --cookie ([System.Net.NetworkCredential]::new("", $adminCookie).Password) --write-out "\nHTTP status: %{http_code}\n" "http://localhost:5000/api/admin/dashboard"
```

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "counts": {
      "users": 11,
      "wishlists": 7,
      "giftItems": 10,
      "openReports": 1,
      "activeStores": 2,
      "activeOccasionTypes": 5
    },
    "recentReports": [
      {
        "id": "[REDACTED]",
        "reportedContent": "[REDACTED]",
        "type": "Wishlist",
        "reason": "other",
        "createdAt": "2026-12-05T15:44:05.703Z",
        "status": "Open"
      }
    ]
  }
}
```

**Result:** Passed. The endpoint returned dashboard counts and the recent open report.

## Additional authenticated cURL tests

Use the administrator session from Test 2. Replace `<path>` below with the path shown for each test. All examples use `GET` and have no request body.

```powershell
curl.exe -sS --max-time 10 --cookie ([System.Net.NetworkCredential]::new("", $adminCookie).Password) --write-out "\nHTTP status: %{http_code}\n" "http://localhost:5000<path>"
```

Identifiers and personal or report text values are redacted where applicable.

### List users

`GET /api/admin/users?page=1&limit=1`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": "[REDACTED]",
      "name": "[REDACTED]",
      "email": "[REDACTED]",
      "status": "active",
      "registries": 0
    }
  ]
}
```

**Result:** Passed. `page` selects the page and `limit` sets the maximum number of entries. This request returned one user.

### List open reports

`GET /api/admin/reports?filter=Open`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": "[REDACTED]",
      "reportedContent": "[REDACTED]",
      "type": "Wishlist",
      "reason": "other",
      "createdAt": "2026-12-05T15:44:05.703Z",
      "status": "Open"
    }
  ]
}
```

**Result:** Passed. The returned report had status `Open`.

### List closed reports

`GET /api/admin/reports?filter=Closed`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": "[REDACTED]",
      "reportedContent": "[REDACTED]",
      "type": "Wishlist",
      "reason": "spam",
      "createdAt": "2026-12-05T15:13:06.530Z",
      "status": "Closed"
    }
  ]
}
```

**Result:** Passed. The returned report had status `Closed`.

### List supported stores

`GET /api/admin/stores`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": "[REDACTED]",
      "name": "Amazon",
      "domain": "amazon.sa",
      "isActive": true
    },
    {
      "id": "[REDACTED]",
      "name": "Omnia Test Store",
      "domain": "omnia-test-store.example.com",
      "isActive": true
    }
  ]
}
```

**Result:** Passed. The response included Amazon Saudi Arabia as an active store.

### List occasion types

`GET /api/admin/occasion-types`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": "[REDACTED]",
      "name": "Baby Shower",
      "isActive": true,
      "wishlistCount": 0
    },
    {
      "id": "[REDACTED]",
      "name": "Birthday",
      "isActive": true,
      "wishlistCount": 1
    },
    {
      "id": "[REDACTED]",
      "name": "Eid",
      "isActive": true,
      "wishlistCount": 0
    },
    {
      "id": "[REDACTED]",
      "name": "Gathering",
      "isActive": true,
      "wishlistCount": 0
    },
    {
      "id": "[REDACTED]",
      "name": "Graduation",
      "isActive": true,
      "wishlistCount": 2
    }
  ]
}
```

**Result:** Passed. Each occasion includes the number of wishlists that use it.

### Get report details

`GET /api/admin/reports/{id}`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "reportedContent": "[REDACTED]",
    "type": "Wishlist",
    "reason": "other",
    "createdAt": "2026-12-05T15:44:05.703Z",
    "status": "Open",
    "details": "[REDACTED]",
    "reporter": "Guest",
    "decision": null,
    "action": "none",
    "decisionNote": "",
    "reviewedBy": null,
    "reviewedAt": null,
    "giftId": null,
    "registryId": "[REDACTED]",
    "priceHalalas": null,
    "visibility": "public",
    "isHidden": false
  }
}
```

**Result:** Passed. Replace `{id}` with a report ID from the list response. The open report had no review decision.

### Reject an invalid report filter

`GET /api/admin/reports?filter=Invalid`

Observed response status: `400 Bad Request`

```json
{
  "success": false,
  "message": "Report filter must be Open or Closed."
}
```

**Result:** Passed. The API rejected the unsupported value and listed the accepted values.

## User details and write requests

Use the administrator session from Test 2. Replace `{id}` with the ID of the record being tested. Send JSON request bodies with `Content-Type: application/json`. Include `X-Omnia-CSRF: 1` for write requests. The CSRF rejection test omitted that header on purpose.

### Get user details

`GET /api/admin/users/{id}`

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "name": "[REDACTED]",
    "email": "[REDACTED]",
    "status": "active",
    "registries": 0,
    "joinedAt": "2026-12-05T16:10:13.573Z",
    "role": "owner",
    "gifts": 0,
    "suspensionReason": ""
  }
}
```

### Reject store creation without the CSRF header

`POST /api/admin/stores`

Request body

```json
{
  "name": "Curl Test Store",
  "domain": "curl-test-store.example.com",
  "isActive": true
}
```

Observed response status: `403 Forbidden`

```json
{
  "success": false,
  "data": null,
  "message": "CSRF protection validation failed"
}
```

### Create a supported store

`POST /api/admin/stores`

Request body

```json
{
  "name": "Curl Test Store",
  "domain": "curl-test-store.example.com",
  "isActive": true
}
```

Observed response status: `201 Created`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "name": "Curl Test Store",
    "domain": "curl-test-store.example.com",
    "isActive": true
  }
}
```

### Deactivate the test store

`PATCH /api/admin/stores/{id}`

Request body

```json
{
  "name": "Curl Test Store",
  "domain": "curl-test-store.example.com",
  "isActive": false
}
```

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "name": "Curl Test Store",
    "domain": "curl-test-store.example.com",
    "isActive": false
  }
}
```

### Create an occasion type

`POST /api/admin/occasion-types`

Request body

```json
{
  "name": "Curl Test Occasion",
  "isActive": true
}
```

Observed response status: `201 Created`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "name": "Curl Test Occasion",
    "isActive": true
  }
}
```

### Deactivate the test occasion type

`PATCH /api/admin/occasion-types/{id}`

Request body

```json
{
  "name": "Curl Test Occasion",
  "isActive": false
}
```

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "name": "Curl Test Occasion",
    "isActive": false
  }
}
```

### Suspend the test user

`PATCH /api/admin/users/{id}/status`

Request body

```json
{
  "status": "suspended",
  "reason": "Temporary suspension for cURL testing"
}
```

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "status": "suspended",
    "suspensionReason": "Temporary suspension for cURL testing"
  }
}
```

### Reactivate the test user

`PATCH /api/admin/users/{id}/status`

Request body

```json
{
  "status": "active"
}
```

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "status": "active",
    "suspensionReason": ""
  }
}
```

### Dismiss the test report

`PATCH /api/admin/reports/{id}/decision`

Request body

```json
{
  "decision": "dismissed",
  "action": "none",
  "reason": "Dismissed during cURL testing"
}
```

Observed response status: `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "[REDACTED]",
    "status": "dismissed",
    "action": "none",
    "decisionNote": "Dismissed during cURL testing",
    "reviewedBy": "[REDACTED]",
    "reviewedAt": "2026-12-05T16:45:53.753Z",
    "updatedAt": "2026-12-05T16:45:53.753Z"
  }
}
```
