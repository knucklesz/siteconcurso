
// Instalação do Service Worker
self.addEventListener("install", (event) => {
    console.log("Service Worker instalado");

    event.waitUntil(self.skipWaiting());
});

// Ativação do Service Worker
self.addEventListener("activate", (event) => {
    console.log("Service Worker ativado");

    event.waitUntil(self.clients.claim());
});

// Recebimento de notificações
self.addEventListener("push", (event) => {
    event.waitUntil(
        self.registration.showNotification(
            "Concurso Estudo",
            {
                body: "Está na hora de estudar!",
                tag: "revisao-diaria"
            }
        )
    );
});

// Abertura do aplicativo pela notificação
self.addEventListener("notificationclick", (event) => {
    event.notification.close();

    event.waitUntil(
        self.clients.openWindow("/")
    );
});
