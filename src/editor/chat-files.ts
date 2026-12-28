// Which files may be added to a message, and making them ready for the agent. See data-model.md of the chat.
import { type ChatFile, LIMITS } from "../bridge/chat";
import { plain } from "../bridge/messages";

type Picture = Extract<ChatFile, { kind: "picture" }>;

/** Draws a picture again, smaller and without its hidden data. Replaced by a fake one in tests. */
export type Draw = (picture: Blob) => Promise<Pick<Picture, "type" | "data">>;

export interface Accepted {
  /** With those that were there before. */
  readonly files: readonly ChatFile[];
  /** Why one of them wasn't added, and what to do instead. The first reason, when there are several. */
  readonly refusal?: string;
}

const TEXTS = /\.(txt|csv|md|markdown)$/i;

/** Pixels on the long side of a picture. More costs the agent time and shows it nothing new. */
const LARGEST = 2_048;

/** The first bytes of each kind of picture. The name of a file may lie. */
const PICTURES: readonly RegExp[] = [/^\x89PNG\r\n/, /^\xff\xd8\xff/, /^GIF8[79]a/, /^RIFF[^]{4}WEBP/];

export async function addFiles(before: readonly ChatFile[], given: readonly File[], draw: Draw): Promise<Accepted> {
  const files = [...before];
  let refusal: string | undefined;
  for (const file of given) {
    const answer = files.length < LIMITS.files ? await read(file, draw) : `A message can have ${LIMITS.files} files. Send these first, then add the others.`;
    if (typeof answer === "string") refusal ??= answer;
    else if (lengthOf([...files, answer]) > LIMITS.texts) refusal ??= `“${answer.name}” is too long. Add only the part that matters.`;
    else files.push(answer);
  }
  return { files, ...(refusal !== undefined && { refusal }) };
}

const lengthOf = (files: readonly ChatFile[]): number => files.reduce((sum, file) => sum + (file.kind === "text" ? file.text.length : 0), 0);

/** The file, or why it can't be added. */
async function read(file: File, draw: Draw): Promise<ChatFile | string> {
  // Some systems give the folder too.
  const name = plain(file.name.split(/[/\\]/).at(-1) ?? "", 100) || "File";
  if (file.size > LIMITS.file) return `“${name}” is too big. The limit is 10 MB.`;
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    // A folder, or a file that has just been moved.
    return `“${name}” can't be read. Add a picture or a text file.`;
  }
  const start = String.fromCharCode(...bytes.subarray(0, 12));
  if (PICTURES.some((picture) => picture.test(start))) {
    try {
      return { kind: "picture", name, ...(await draw(file)) };
    } catch {
      return `“${name}” is damaged. Add another picture.`;
    }
  }
  if (start.startsWith("%PDF")) return "A PDF can't be read here. Take a picture of the page, and add that.";
  if (/^[^]{4}ftyp(hei|hev|mif)/.test(start)) return `“${name}” can't be read here. Save it as a JPEG, and add that.`;
  const text = TEXTS.test(name) ? decode(bytes) : undefined;
  return text === undefined ? `“${name}” can't be read here. Add a picture or a text file.` : { kind: "text", name, text };
}

/**
 * As a JPEG, which stays small enough for five photos in one message. What a phone writes into a photo, such as the place, isn't
 * drawn. A moving picture gives its first moment.
 */
export const drawPicture: Draw = async (picture) => {
  const image = await createImageBitmap(picture);
  try {
    const scale = Math.min(1, LARGEST / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser can't draw");
    // Under what is see-through, where a JPEG would be black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const [start, data] = canvas.toDataURL("image/jpeg", 0.9).split(",");
    if (start !== "data:image/jpeg;base64" || !data) throw new Error("The picture is too large to draw");
    return { type: "image/jpeg", data };
  } finally {
    image.close();
  }
};

/** Nothing when it isn't text. */
function decode(bytes: Uint8Array): string | undefined {
  const isUtf16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (isUtf16) return new TextDecoder(bytes[0] === 0xff ? "utf-16le" : "utf-16be").decode(bytes);
  if (bytes.includes(0)) return undefined;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // As Excel saves a CSV file on Windows.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
