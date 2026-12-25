import { Extension } from "@tiptap/core";
import {
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/** A file on its way to the server, and where it will be in the text. */
type Upload = { id: string; name: string; pos: number };

const key = new PluginKey<Upload[]>("uploadPlaces");

export const startUploads = (tr: Transaction, uploads: Upload[]) =>
  tr.setMeta(key, { started: uploads }).setMeta("addToHistory", false);

/** Takes away the place of a file, once it is there or could not be sent. */
export const endUpload = (tr: Transaction, id: string) =>
  tr.setMeta(key, { ended: id });

export const getUploadPlace = (state: EditorState, id: string) =>
  key.getState(state)?.find((upload) => upload.id === id)?.pos;

function draw({ name }: Upload): HTMLElement {
  const element = document.createElement("div");
  element.className = "file-block";
  element.role = "status";
  element.dataset.uploading = "";
  const title = document.createElement("span");
  title.textContent = name;
  const state = document.createElement("small");
  state.textContent = "Uploading…";
  element.append(title, state);
  return element;
}

/**
 * Shows where files will be while they are sent. They only come into the document once
 * the server has them, so it never has one that is missing.
 */
export const UploadPlaces = Extension.create({
  name: "uploadPlaces",
  addProseMirrorPlugins: () => [
    new Plugin<Upload[]>({
      key,
      state: {
        init: () => [],
        apply(tr, uploads) {
          const { started = [], ended } = tr.getMeta(key) ?? {};
          return uploads.length + started.length === 0
            ? uploads
            : [
                ...uploads
                  .filter(({ id }) => id !== ended)
                  .map((upload) => ({
                    ...upload,
                    // After a file before it that has arrived.
                    pos: tr.mapping.map(upload.pos, 1),
                  })),
                ...started,
              ];
        },
      },
      props: {
        decorations: (state) =>
          DecorationSet.create(
            state.doc,
            key.getState(state)!.map((upload) =>
              Decoration.widget(upload.pos, () => draw(upload), {
                key: upload.id,
              }),
            ),
          ),
      },
    }),
  ],
});
