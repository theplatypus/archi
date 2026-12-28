-- Archi Chat. Archi opens the link "archi-chat:start", and macOS hands it to this application, which starts the helper.
-- Any website can open the link too, so nothing in it is used. scripts/install-chat.ts fills in the names in capitals.

property node : NODE
property startLink : LINK

on run
	display dialog "Archi Chat is ready. There is nothing to do here: Archi opens it when you start a chat." with title "Archi Chat" buttons {"OK"} default button "OK" with icon note giving up after 60
end run

on open location givenLink
	if givenLink is startLink then
		set helper to POSIX path of (path to resource "archi-chat.mjs")
		try
			do shell script "test -x " & quoted form of node
			do shell script quoted form of node & " " & quoted form of helper & " > /dev/null 2>&1 &"
		on error
			activate
			display dialog "Archi Chat can’t find Node any more. It may have been updated or removed." & return & return & "Install Node, then run “npm run install-chat” again in the folder of Archi." with title "Archi Chat" buttons {"OK"} default button "OK" with icon caution giving up after 60
		end try
	end if
	quit
end open location
