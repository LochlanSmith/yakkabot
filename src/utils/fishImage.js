/**
 * Species photos are bundled as assets/fish/<species id>.png and sent as a
 * message attachment so the catch embed can show them with attachment://.
 */
const fs = require('node:fs');
const path = require('node:path');
const { AttachmentBuilder } = require('discord.js');

const FISH_IMAGE_DIR = path.join(__dirname, '..', '..', 'assets', 'fish');

function getFishImagePath(species) {
  if (!species?.id) return null;
  const file = path.join(FISH_IMAGE_DIR, `${species.id}.png`);
  return fs.existsSync(file) ? file : null;
}

/**
 * Set the species photo as the embed image. Returns the attachment to send
 * with the message, or null when no photo is bundled for the species.
 */
function attachFishImage(embed, species) {
  const file = getFishImagePath(species);
  if (!file) return null;
  const name = path.basename(file);
  embed.setImage(`attachment://${name}`);
  return new AttachmentBuilder(file, { name });
}

/**
 * Embeds rebuilt from a posted message carry the attachment's signed CDN URL,
 * which expires. Point the image back at the message's retained attachment.
 */
function keepAttachedFishImage(embed, message) {
  const attachment = message?.attachments?.first?.();
  if (attachment && embed.data.image?.url) embed.setImage(`attachment://${attachment.name}`);
  return embed;
}

module.exports = { FISH_IMAGE_DIR, getFishImagePath, attachFishImage, keepAttachedFishImage };
