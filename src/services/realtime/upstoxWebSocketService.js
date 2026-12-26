import protobuf from "protobufjs";
import { getWebSocketAuthorization } from "../market/providers/upstoxProvider";

const MODES = new Set(["ltpc", "full", "full_d30", "option_greeks"]);
let decoderPromise;

function getDecoder() {
  if (!decoderPromise) decoderPromise = protobuf.load("/MarketDataFeed.proto").then((root) => root.lookupType("com.upstox.marketdatafeederv3udapi.rpc.proto.FeedResponse"));
  return decoderPromise;
}

function normalizeFeed(message) {
  const json = message.toJSON({ longs: Number, enums: String, defaults: false, arrays: true, objects: true });
  return json;
}

export async function createUpstoxWebSocket({ instrumentKeys = [], mode = "ltpc", onOpen, onMessage, onStatus, onError }) {
  if (!instrumentKeys.length) throw new Error("At least one instrument key is required.");
  if (!MODES.has(mode)) throw new Error(`Unsupported Upstox feed mode: ${mode}`);
  const { authorizedRedirectUri } = await getWebSocketAuthorization();
  if (!authorizedRedirectUri) throw new Error("Upstox did not return a WebSocket authorization URL.");
  const FeedResponse = await getDecoder();
  const socket = new WebSocket(authorizedRedirectUri);
  socket.binaryType = "arraybuffer";
  socket.onopen = () => {
    onStatus?.("connected");
    const payload = JSON.stringify({ guid: crypto.randomUUID(), method: "sub", data: { mode, instrumentKeys } });
    socket.send(new TextEncoder().encode(payload));
    onOpen?.(socket);
  };
  socket.onmessage = (event) => {
    try {
      if (typeof event.data === "string") return onMessage?.(JSON.parse(event.data));
      const bytes = event.data instanceof ArrayBuffer ? new Uint8Array(event.data) : new Uint8Array(event.data);
      onMessage?.(normalizeFeed(FeedResponse.decode(bytes)));
    } catch (error) { onError?.(error); }
  };
  socket.onerror = (event) => { onStatus?.("error"); onError?.(event); };
  socket.onclose = (event) => onStatus?.("disconnected", event);
  return {
    socket,
    unsubscribe(keys = instrumentKeys) {
      if (socket.readyState === WebSocket.OPEN) socket.send(new TextEncoder().encode(JSON.stringify({ guid: crypto.randomUUID(), method: "unsub", data: { instrumentKeys: keys } })));
    },
    changeMode(keys, targetMode) {
      if (socket.readyState === WebSocket.OPEN && MODES.has(targetMode)) socket.send(new TextEncoder().encode(JSON.stringify({ guid: crypto.randomUUID(), method: "change_mode", data: { mode: targetMode, instrumentKeys: keys } })));
    },
    disconnect() {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000, "client_disconnect");
      }
    },
  };
}
