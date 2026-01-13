document.querySelectorAll('.agent-float').forEach(icon => {
  icon.addEventListener('mouseover', () => {
    icon.style.transform = 'scale(1.15)';
  });

  icon.addEventListener('mouseout', () => {
    icon.style.transform = '';
  });
});
