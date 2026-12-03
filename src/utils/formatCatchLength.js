function formatCatchLength(lengthCm, species) {
  const basis = species?.gameLengthBasis || (species?.weightLengthBasis === 'FL' ? 'FL' : 'TL');
  return `${Number(lengthCm).toFixed(1)}${basis === 'ML' ? ' cm ML' : ' cm'}`;
}

module.exports = { formatCatchLength };
