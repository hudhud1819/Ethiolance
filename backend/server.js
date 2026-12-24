require("dotenv").config();

const http = require("http");
const app = require("./app");

const { initializeSocket } = require("./src/messages/message.socket");

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

// Initialize Socket.IO
initializeSocket(server);

server.listen(PORT, () => {
    console.log(`EthioLance server running on port ${PORT}`);
    console.log("Socket.IO server is ready");
});