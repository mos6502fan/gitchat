/**
 * Browser-side P2P primitives.
 * ECDH P-256 derives an AES-256-GCM key; private keys are non-extractable.
 * The relay carries only signaling envelopes, never media streams.
 */
const encoder = new TextEncoder();
const decoder = new TextDecoder();
export type PeerIdentity = { publicKey: JsonWebKey; privateKey: CryptoKey };
export async function createPeerIdentity(): Promise<PeerIdentity> {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
  return { publicKey: await crypto.subtle.exportKey("jwk", pair.publicKey), privateKey: pair.privateKey };
}
export async function importPeerPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, true, []);
}
export async function deriveChatKey(privateKey: CryptoKey, peerPublicKey: CryptoKey): Promise<CryptoKey> {
  return crypto.subtle.deriveKey({ name: "ECDH", public: peerPublicKey }, privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export type EncryptedEnvelope = { v: 1; alg: "A256GCM"; iv: string; data: string };
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
export async function encryptText(key: CryptoKey, text: string): Promise<EncryptedEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(text));
  return { v: 1, alg: "A256GCM", iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}
export async function decryptText(key: CryptoKey, envelope: EncryptedEnvelope): Promise<string> {
  if (envelope.v !== 1 || envelope.alg !== "A256GCM") throw new Error("Unsupported encrypted message format.");
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(envelope.iv) }, key, fromBase64(envelope.data));
  return decoder.decode(clear);
}
export function createPeerConnection(iceServers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }]): RTCPeerConnection {
  return new RTCPeerConnection({ iceServers, bundlePolicy: "max-bundle" });
}
export async function createDataChannelOffer(pc: RTCPeerConnection): Promise<RTCSessionDescriptionInit> {
  pc.createDataChannel("gitchat", { ordered: true });
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  return offer;
}
export async function acceptDataChannelOffer(pc: RTCPeerConnection, offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
  await pc.setRemoteDescription(offer);
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  return answer;
}
