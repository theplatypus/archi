// Project files on the user's computer. Chrome and Edge write to the same file again. Elsewhere, each save
// downloads a new copy. See research.md, section 9.

export interface ProjectFile {
  /** With its extension, such as "House.archi". */
  readonly name: string;
  /** Missing where the browser can't write to the file again. */
  readonly handle?: FileSystemFileHandle;
}

export interface ChosenFile {
  readonly file: ProjectFile;
  /** Reads the file as it is now. */
  readonly read: () => Promise<string>;
}

export interface Files {
  /** Lets the user choose a project. Undefined when they change their mind. */
  readonly choose: () => Promise<ChosenFile | undefined>;
  /** Writes to the given file, or where the user chooses. Undefined when they change their mind. */
  readonly save: (text: string, name: string, file?: ProjectFile) => Promise<ProjectFile | undefined>;
}

interface PickerOptions {
  readonly id: string;
  readonly types: readonly { readonly description: string; readonly accept: Readonly<Record<string, readonly string[]>> }[];
  readonly suggestedName?: string;
}

// Not in TypeScript's own types, because Safari and Firefox don't have them.
declare global {
  interface Window {
    showOpenFilePicker?: (options: PickerOptions) => Promise<[FileSystemFileHandle]>;
    showSaveFilePicker?: (options: PickerOptions) => Promise<FileSystemFileHandle>;
  }
}

const EXTENSION = ".archi";
const TYPE = "application/vnd.archi+json";
/** With an id, the browser opens its window in the folder used last. */
const PICKER: PickerOptions = { id: "archi", types: [{ description: "Archi project", accept: { [TYPE]: [EXTENSION] } }] };

export const browserFiles: Files = {
  async choose() {
    if (!window.showOpenFilePicker) return chooseUpload();
    const picked = await unlessCancelled(window.showOpenFilePicker(PICKER));
    if (!picked) return undefined;
    const [handle] = picked;
    return { file: { name: handle.name, handle }, read: async () => decode(await handle.getFile()) };
  },
  async save(text, name, file) {
    if (!window.showSaveFilePicker) return download(text, name);
    const handle = file?.handle ?? (await unlessCancelled(window.showSaveFilePicker({ ...PICKER, suggestedName: name })));
    if (!handle) return undefined;
    await write(handle, text);
    return { name: handle.name, handle };
  },
};

/** The browser writes to a copy, which replaces the file when it is closed. A failure leaves the file as it was. */
async function write(handle: FileSystemFileHandle, text: string): Promise<void> {
  const copy = await handle.createWritable();
  try {
    await copy.write(text);
    await copy.close();
  } catch (error) {
    await copy.abort().catch(() => undefined);
    throw error;
  }
}

/** A file that isn't text reads as empty, instead of with the wrong characters. */
async function decode(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return "";
  }
}

async function unlessCancelled<T>(picking: Promise<T>): Promise<T | undefined> {
  try {
    return await picking;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return undefined;
    throw error;
  }
}

function chooseUpload(): Promise<ChosenFile | undefined> {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = EXTENSION;
  return new Promise((resolve) => {
    input.addEventListener("cancel", () => resolve(undefined));
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      resolve(file && { file: { name: file.name }, read: () => decode(file) });
    });
    input.click();
  });
}

function download(text: string, name: string): ProjectFile {
  const address = URL.createObjectURL(new Blob([text], { type: TYPE }));
  const link = document.createElement("a");
  link.href = address;
  link.download = name;
  link.click();
  // The browser may still be reading it.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
  return { name };
}
