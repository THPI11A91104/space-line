"use strict";

import QRCode from 'qrcode';

window.SpaceLineQR = {

  forCheckin(record) {
    return this.generate({
      username: record.username,
      avatarId: record.avatarId,
    });
  },

  async generate(profile) {
    const textData = typeof profile === 'string' ? profile : JSON.stringify(profile);

    try {
      const dataUrl = await QRCode.toDataURL(textData, {
        width: 720,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      });
      return dataUrl;
    } catch (err) {
      console.error("QRコードの生成に失敗しました:", err);
      return null;
    }
  },
};
