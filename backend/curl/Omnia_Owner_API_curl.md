# Omnia – Owner API (cURL)

Tested on 5 December 2026 against the local backend (`B=http://localhost:5001/api`).

## Setup

~~~bash
read -s "PW?Password: "; echo
curl -s -c /tmp/omnia.txt -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" \
  -d "{\"email\":\"<OWNER_EMAIL>\",\"password\":\"$PW\"}" $B/auth/login; echo; unset PW

api() { curl -s -b /tmp/omnia.txt -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" -w "\n→ %{http_code}\n\n" "$@"; }
B=http://localhost:5001/api
~~~

## 1. Create a wishlist with a name that is too short

~~~bash
api -X POST $B/registries -d '{"name":"Hi"}'
~~~
~~~
{"success":false,"data":null,"message":"Please check the highlighted fields.","errors":{"name":"Registry name must be 3–60 characters."}}
→ 400
~~~

## 2. Create a wishlist

~~~bash
api -X POST $B/registries -d '{"name":"cURL Test List"}'
~~~
~~~
{"success":true,"data":{"ownerId":"2575818c-e9b1-48b8-a89f-53af516c259d","name":"cURL Test List","occasionTypeId":null,"date":null,"note":"","visibility":"linkOnly","status":"draft","isHidden":false,"hiddenReason":"","createdAt":"2026-12-05T15:47:09.261Z","updatedAt":"2026-12-05T15:47:09.261Z","id":"5cd1e819-4799-4fc2-9f46-0584600f9e3a"},"message":"Registry created."}
→ 201
~~~

## 3. Share a draft

~~~bash
ID=5cd1e819-4799-4fc2-9f46-0584600f9e3a
api $B/registries/$ID/share
~~~
~~~
{"success":false,"data":null,"message":"Publish your wishlist before sharing it."}
→ 409
~~~

## 4. Publish without an occasion

~~~bash
api -X PATCH $B/registries/$ID -d '{"status":"published"}'
~~~
~~~
{"success":false,"data":null,"message":"Please check the highlighted fields.","errors":{"occasionTypeId":"Pick an occasion type before publishing."}}
→ 400
~~~

## 5. Add a gift with quantity 21

~~~bash
api -X POST $B/registries/$ID/gifts -d '{"name":"Mugs","quantity":21}'
~~~
~~~
{"success":false,"data":null,"message":"Please check the highlighted fields.","errors":{"quantity":"Quantity must be a whole number from 1 to 20."}}
→ 400
~~~

## 6. Add a gift

~~~bash
api -X POST $B/registries/$ID/gifts -d '{"name":"Lamp","price":120}'
~~~
~~~
{"success":true,"data":{"registryId":"5cd1e819-4799-4fc2-9f46-0584600f9e3a","name":"Lamp","quantity":1,"reservedUnits":0,"pledgedHalalas":0,"notes":"","imageUrl":null,"productUrl":null,"storeName":null,"isGroupGift":false,"createdAt":"2026-12-05T15:48:16.317Z","updatedAt":"2026-12-05T15:48:16.317Z","id":"4ca13d9f-def9-4f69-bee2-b8b26e1e898c","price":120},"message":"Gift added."}
→ 201
~~~

## 7. Edit a gift

~~~bash
GIFT=4ca13d9f-def9-4f69-bee2-b8b26e1e898c
api -X PATCH $B/registries/$ID/gifts/$GIFT -d '{"quantity":2}'
~~~
~~~
{"success":true,"data":{"registryId":"5cd1e819-4799-4fc2-9f46-0584600f9e3a","name":"Lamp","quantity":2,"reservedUnits":0,"pledgedHalalas":0,"notes":"","imageUrl":null,"productUrl":null,"storeName":null,"isGroupGift":false,"createdAt":"2026-12-05T15:48:16.317Z","updatedAt":"2026-12-05T15:48:35.639Z","id":"4ca13d9f-def9-4f69-bee2-b8b26e1e898c","price":120},"message":"Gift updated."}
→ 200
~~~

## 8. Delete a gift

~~~bash
api -X DELETE $B/registries/$ID/gifts/$GIFT
~~~
~~~
{"success":true,"data":null,"message":"Gift removed."}
→ 200
~~~

## 9. A wishlist that is not yours or does not exist

~~~bash
api $B/registries/aaaaaaaa-0000-4000-8000-000000000099
~~~
~~~
{"success":false,"data":null,"message":"Registry not found."}
→ 404
~~~

## 10. Active occasion types

~~~bash
api $B/occasion-types
~~~
~~~
{"success":true,"data":[{"id":"998d87f3-3b5e-46c0-9f98-052349964b7c","name":"Baby Shower"},{"id":"754dd4df-74a7-4559-840c-bc408e28da1c","name":"Birthday"},{"id":"da8b64c5-c380-4416-a598-9102807fe242","name":"Eid"},{"id":"89654bf3-aaff-4324-90ec-a11dd0ecaf13","name":"Gathering"},{"id":"5e186722-efb7-42d7-ab39-85d29089d813","name":"Graduation"}],"message":"Success"}
→ 200
~~~

## 11. Product preview: supported store

~~~bash
api -X POST $B/products/preview -d '{"productUrl":"https://www.amazon.sa/-/en/Marciano-Shoulder-Crossbody-Handbag-Leather/dp/B0BSQH344J"}'
~~~
~~~
{"success":true,"data":{"fetched":true,"name":"Marciano Shoulder Crossbody Handbag Leather","imageUrl":null,"price":null,"productUrl":"https://www.amazon.sa/-/en/Marciano-Shoulder-Crossbody-Handbag-Leather/dp/B0BSQH344J"},"message":"Product details found."}
→ 200
~~~

## 12. Product preview: unsupported store

~~~bash
api -X POST $B/products/preview -d '{"productUrl":"https://www.example.com/item"}'
~~~
~~~
{"success":true,"data":{"fetched":false,"reason":"unsupported","productUrl":"https://www.example.com/item"},"message":"We can't auto-fill from this store yet. Enter the details manually."}
→ 200
~~~

## 13. Product preview: http link

~~~bash
api -X POST $B/products/preview -d '{"productUrl":"http://www.amazon.sa/dp/B0C1234567"}'
~~~
~~~
{"success":false,"data":null,"message":"Please check the highlighted fields.","errors":{"productUrl":"Product link must be a valid https URL."}}
→ 400
~~~

## 14. Log out, then try again

~~~bash
api -X POST $B/auth/logout
api $B/registries
rm /tmp/omnia.txt
~~~
~~~
{"success":true,"data":null,"message":"Logout successful"}
→ 200

{"success":false,"data":null,"message":"Session expired. Please log in again."}
→ 401
~~~
