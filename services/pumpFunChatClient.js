const { io } = require('socket.io-client');
const EventEmitter = require('events');

class PumpFunChatEmitter extends EventEmitter {}
const pumpFunChatEmitter = new PumpFunChatEmitter();

let pumpChatSocket = null;
let isConnected = false;

function connectToPumpFunChat(tokenAddress) {
  console.log('[Pump.fun Chat] Starting connection...');

  if (!tokenAddress) {
    console.log('[Pump.fun Chat] Token address not provided. Skipping.');
    return;
  }

  if (pumpChatSocket && pumpChatSocket.connected) {
    console.log('[Pump.fun Chat] Already connected');
    return;
  }

  pumpChatSocket = io("https://livechat.pump.fun", {
    path: "/socket.io",
    transports: ["websocket"],
    auth: {},
    reconnection: true,
    autoConnect: true,
    forceNew: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 2000
  });

  setupChatEventListeners(tokenAddress);
}

function setupChatEventListeners(tokenAddress) {
  pumpChatSocket.on("connect", () => {
    console.log("[Pump.fun Chat] Connected! Socket ID:", pumpChatSocket.id);
    isConnected = true;
    pumpFunChatEmitter.emit('status', 'connected');
    
    setTimeout(() => {
      joinChatRoom(tokenAddress);
    }, 1000);
  });

  pumpChatSocket.on("disconnect", (reason) => {
    console.log("[Pump.fun Chat] Disconnected:", reason);
    isConnected = false;
    pumpFunChatEmitter.emit('status', 'disconnected');
  });

  pumpChatSocket.on("connect_error", (error) => {
    console.log("[Pump.fun Chat] Connection error:", error.message);
  });

  const chatEvents = [
    "message", "chat", "newMessage", "messageReceived",
    "roomMessage", "chatMessage", "participants", "userMessage",
    "coinChat", "tradeChat", "globalMessage", "broadcast"
  ];

  chatEvents.forEach(event => {
    pumpChatSocket.on(event, (data) => {
      if (data && (data.text || data.message)) {
        const chatMessage = {
          username: data.username || data.user || 'Anonymous',
          text: data.text || data.message,
          timestamp: new Date().toISOString(),
          source: 'pumpfun'
        };
        pumpFunChatEmitter.emit('chatMessage', chatMessage);
      }
    });
  });
}

function joinChatRoom(tokenAddress) {
  if (!pumpChatSocket || !pumpChatSocket.connected) return;
  
  console.log("[Pump.fun Chat] Joining chat room...");
  
  pumpChatSocket.emit("join", tokenAddress);
  pumpChatSocket.emit("subscribe", { room: tokenAddress });
  pumpChatSocket.emit("joinRoom", { roomId: tokenAddress });
  pumpChatSocket.emit("join", { room: tokenAddress, type: "chat" });

  setTimeout(() => {
    if (pumpChatSocket && pumpChatSocket.connected) {
      pumpChatSocket.emit("getMessages", tokenAddress);
      pumpChatSocket.emit("history", tokenAddress);
    }
  }, 2000);
}

function getChatStatus() {
  return {
    connected: isConnected,
    socketId: pumpChatSocket?.id || null
  };
}

function disconnectPumpFunChat() {
  if (pumpChatSocket && pumpChatSocket.connected) {
    console.log('[Pump.fun Chat] Disconnecting...');
    pumpChatSocket.disconnect();
    pumpChatSocket = null;
    isConnected = false;
  }
}

module.exports = {
  connectToPumpFunChat,
  disconnectPumpFunChat,
  pumpFunChatEmitter,
  getChatStatus
};
