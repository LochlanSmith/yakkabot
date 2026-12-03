function formatLength(lengthCm, species) {
  const basis = species?.gameLengthBasis || (species?.weightLengthBasis === 'FL' ? 'FL' : 'TL');
  const suffix = basis === 'ML' ? ' cm ML' : basis === 'FL' ? ' cm FL' : ' cm TL';
  return `${Number(lengthCm).toFixed(1)}${suffix}`;
}

module.exports = { formatLength };
