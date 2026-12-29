// What Archi is, under which licence, and where its source is. Only in the page for the web: the downloaded one comes with its files.
import { Dialog } from "radix-ui";
import { version } from "../bridge/messages";
import { DOWNLOAD, LICENCE, SOURCE } from "../online";

/** `onClosed` puts the keyboard back where the user was. */
export function About({ isOpen, onClose, onClosed }: { isOpen: boolean; onClose: () => void; onClosed: () => void }) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          className="card dialog about"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed();
          }}
        >
          <Dialog.Title>About Archi</Dialog.Title>
          <Dialog.Description>Version {version}. Free software, under the AGPL-3.0 licence.</Dialog.Description>
          <ul>
            <li>
              <Away to="/privacy">What happens to my plan (privacy)</Away>
            </li>
            {SOURCE !== undefined && (
              <li>
                <Away to={SOURCE}>Source of this version</Away>
              </li>
            )}
            <li>
              <Away to={LICENCE}>Licence</Away>
            </li>
            {DOWNLOAD !== undefined && (
              <li>
                <Away to={DOWNLOAD}>Archi for my own computer</Away>
              </li>
            )}
          </ul>
          <p>Archi is an independent project. It isn’t made, endorsed or sponsored by OpenAI, Anthropic, Mistral AI or any other company behind an assistant.</p>
          <div className="actions">
            <Dialog.Close className="tool primary">Close</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Leaves the plan open, in its own tab. */
export function Away({ to, children }: { to: string; children: string }) {
  return (
    <a href={to} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
