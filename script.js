const TELEGRAM_BOT_TOKEN = '...';
const TELEGRAM_CHAT_ID = '...';

document.addEventListener('DOMContentLoaded', function() {

    // ===== Helper: scroll past fixed header =====
    function scrollToSection(id) {
        const target = document.getElementById(id);
        if (!target) return;
        const header = document.querySelector('.header');
        const headerHeight = header ? header.offsetHeight : 0;
        const top = target.getBoundingClientRect().top + window.pageYOffset - headerHeight - 20;
        window.scrollTo({ top, behavior: 'smooth' });
    }

    // ===== Burger Menu =====
    const burger = document.getElementById('burger');
    const navLinks = document.getElementById('navLinks');

    if (burger) {
        burger.addEventListener('click', function() {
            burger.classList.toggle('open');
            navLinks.classList.toggle('open');
        });

        // Close menu when link is clicked
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', function() {
                burger.classList.remove('open');
                navLinks.classList.remove('open');
            });
        });
    }

    // ===== Hero Button Click =====
    const heroButton = document.getElementById('heroButton');
    if (heroButton) {
        heroButton.addEventListener('click', function() {
            scrollToSection('booking');
        });
    }

    // ===== Smooth Scrolling for Navigation Links =====
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href !== '#') {
                const id = href.replace('#', '');
                const target = document.getElementById(id);
                if (target) {
                    e.preventDefault();
                    scrollToSection(id);
                }
            }
        });
    });

    // ===== Gallery Filter Functionality =====
    const filterBtns = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const filterValue = this.getAttribute('data-filter');

            filterBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            galleryItems.forEach(item => {
                if (filterValue === 'all') {
                    item.classList.remove('hidden');
                } else {
                    const itemCategory = item.getAttribute('data-category');
                    if (itemCategory === filterValue) {
                        item.classList.remove('hidden');
                    } else {
                        item.classList.add('hidden');
                    }
                }
            });
        });
    });

    // ===== Booking Form Submission → Telegram =====
    const bookingForm = document.getElementById('bookingForm');
    const successMessage = document.getElementById('successMessage');
    const submitBtn = bookingForm ? bookingForm.querySelector('button[type="submit"]') : null;

    if (bookingForm) {
        bookingForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const name    = document.getElementById('name').value.trim();
            const phone   = document.getElementById('phone').value.trim();
            const service = document.getElementById('service').value;
            const date    = document.getElementById('date').value;
            const people  = document.getElementById('people').value;
            const message = document.getElementById('message').value.trim();

            if (!name || !phone || !service || !date || !people) {
                alert('Please fill in all required fields!');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Sending...';
            }

            const text =
                `📋 New Booking Request\n` +
                `👤 Name: ${name}\n` +
                `📞 Phone: ${phone}\n` +
                `🎣 Service: ${service}\n` +
                `📅 Date: ${date}\n` +
                `👥 People: ${people}\n` +
                (message ? `💬 Notes: ${message}` : '');

            try {
                const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: TELEGRAM_CHAT_ID,
                        text: text
                    })
                });

                const data = await res.json();

                if (data.ok) {
                    successMessage.style.display = 'block';
                    bookingForm.style.display = 'none';

                    setTimeout(function() {
                        bookingForm.reset();
                        bookingForm.style.display = 'block';
                        successMessage.style.display = 'none';
                    }, 4000);
                } else {
                    throw new Error(data.description || 'Telegram error');
                }
            } catch (err) {
                console.error('Error:', err);
                alert('Error sending: ' + err.message);
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Submit Request';
                }
            }
        });
    }

});
