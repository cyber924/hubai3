# 생활다운샵 Firestore additive permissions

The shared Firebase project's existing live rules must **not** be replaced with this repository's older rules file. The following block was added to the live shared rules under `/databases/{database}/documents`, using its existing `signedIn`, `ownsExisting` and `ownsIncoming` helper functions. Existing collections and credentials were not changed.

```text
match /downshopContent/{docId} {
  function shopAdmin() { return signedIn() && request.auth.token.email == 'cyber924@naver.com'; }
  function validShop(d) {
    return docId == 'dnshop-' + d.id && d.shopNamespace == 'downnara-shop' &&
      d.status == 'published' && d.visibility == 'public' &&
      ((d.kind == 'product' && docId.matches('^dnshop-dn-[1-6]-[0-9]{2}$')) ||
       (d.kind == 'news' && docId.matches('^dnshop-dnnews-[a-f0-9]{24}$')));
  }
  allow read: if resource.data.status == 'published' && resource.data.visibility == 'public';
  allow create: if shopAdmin() && ownsIncoming() && validShop(request.resource.data);
  allow update: if shopAdmin() && ownsExisting() && ownsIncoming() && validShop(resource.data) && validShop(request.resource.data) && request.resource.data.kind == resource.data.kind;
  allow delete: if shopAdmin() && ownsExisting() && validShop(resource.data);
}
match /downshopPreferences/{uid} {
  allow get, create, update, delete: if signedIn() && request.auth.uid == uid;
  allow list: if false;
}
```
