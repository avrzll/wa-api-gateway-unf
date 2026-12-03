export const isGroup = (m) => m.key.remoteJid.endsWith("g.us");

/** Full JID, e.g. 6285174418180@s.whatsapp.net */
export const getSender = (m) =>
  isGroup(m) ? m.key.participantAlt : m.key.remoteJidAlt;

/** Phone number only, e.g. 6285174418180 */
export const getUserId = (m) => getSender(m).split("@")[0];

/** Extract phone number from full JID or plain number string */
export const getUserIdFromSender = (sender) =>
  sender?.includes("@") ? sender.split("@")[0] : sender;

/** Parse user id from command argument (supports plain number or JID) */
export const parseUserIdFromArg = (arg) => {
  if (!arg) return null;
  return arg.includes("@") ? arg.split("@")[0] : arg;
};

/** Target user from command arg, or sender if arg is omitted */
export const getTargetUserId = (m, targetArg) => {
  if (targetArg) return parseUserIdFromArg(targetArg);
  return getUserId(m);
};
