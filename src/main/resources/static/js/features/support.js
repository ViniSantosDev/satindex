async function showContact() {
    const response = await fetch('/api/support');
    if (!response.ok) return;
    const { email } = await response.json();
    if (!email) return;

    const link = document.getElementById('supportEmail');
    link.href = 'mailto:' + email + '?subject=Ajuda%20com%20o%20SatIndex';
    link.textContent = email;
    document.getElementById('contact').hidden = false;
}

showContact().catch(() => {
    // The help topics remain available when contact information cannot be loaded.
});
