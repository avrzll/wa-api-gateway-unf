export const fakeQuoted = async (id, sock, fq, text) => {
  await sock.sendMessage(
    id,
    { text: text },
    {
      quoted: {
        key: {
          participant: "0@s.whatsapp.net",
          remoteJid: "0@s.whatsapp.net",
        },
        message: {
          groupInviteMessage: {
            groupJid: "120363239967208592@g.us",
            inviteCode: "https://chat.whatsapp.com/IOxz9idDoSKGcPWffgtyse",
            groupName: "Tes",
            caption: fq,
            // jpegThumbnail: thumb,
          },
        },
      },
    }
  );
};
