// プッシュ通知を受け取って表示する（サービスワーカー）。
// 通知の設定がある画面（お知らせ・アンケート・プロフィール・管理）を開いたときに登録される。

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "お知らせ";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: data.url || "/dashboard" },
    })
  );
});

// 通知を押したら、アプリの該当ページを開く（すでに開いていれば、その画面を使う）
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || "/dashboard";
  // アプリの中のページだけを開く（組み立てたあとのURLが、このアプリと同じサイトかを確かめる）
  let url = new URL("/dashboard", self.location.origin).href;
  try {
    const u = new URL(path, self.location.origin);
    if (u.origin === self.location.origin) url = u.href;
  } catch {
    // 読めないときは、ホームを開く
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          return client.navigate(url).then((c) => (c || client).focus());
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
