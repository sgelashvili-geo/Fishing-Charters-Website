const TELEGRAM_BOT_TOKEN = '...';
const TELEGRAM_CHAT_ID = '...';

document.addEventListener('DOMContentLoaded', function () {

    // ===== Smooth scroll helper =====
    function scrollToSection(id) {
        const target = document.getElementById(id);
        if (!target) return;

        const header = document.querySelector('.header');
        const headerHeight = header ? header.offsetHeight : 0;
        const top =
            target.getBoundingClientRect().top +
            window.pageYOffset -
            headerHeight -
            20;

        window.scrollTo({
            top: top,
            behavior: 'smooth'
        });
    }

    function normalizePath(path) {
        return path.replace(/index\.html$/, '');
    }

    // ===== Burger Menu =====
    const burger = document.getElementById('burger');
    const navLinks = document.getElementById('navLinks');

    if (burger && navLinks) {
        burger.addEventListener('click', function () {
            burger.classList.toggle('open');
            navLinks.classList.toggle('open');
        });

        navLinks.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                burger.classList.remove('open');
                navLinks.classList.remove('open');
            });
        });
    }

    // ===== Smooth Scrolling for same-page links =====
    document.querySelectorAll('a[href*="#"]').forEach(function (anchor) {
        anchor.addEventListener('click', function (e) {
            const url = new URL(
                this.getAttribute('href'),
                window.location.href
            );

            const samePage =
                normalizePath(url.pathname) ===
                normalizePath(window.location.pathname);

            const id = url.hash.replace('#', '');

            if (!samePage || !id) return;

            const target = document.getElementById(id);
            if (!target) return;

            e.preventDefault();
            scrollToSection(id);
        });
    });

    // ===== Gallery Filters =====
    const filterBtns = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');
    const galleryScroller =
        document.querySelector('.gallery-page-scroll');

    filterBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
            const filterValue =
                this.getAttribute('data-filter');

            filterBtns.forEach(function (button) {
                button.classList.remove('active');
            });

            this.classList.add('active');

            galleryItems.forEach(function (item) {
                const itemCategory =
                    item.getAttribute('data-category');

                const shouldShow =
                    filterValue === 'all' ||
                    itemCategory === filterValue;

                item.classList.toggle(
                    'hidden',
                    !shouldShow
                );
            });

            if (galleryScroller) {
                galleryScroller.scrollLeft = 0;
            }
        });
    });

    // ===== Booking Form =====
    const bookingForm =
        document.getElementById('bookingForm');

    const successMessage =
        document.getElementById('successMessage');

    const submitBtn = bookingForm
        ? bookingForm.querySelector(
            'button[type="submit"]'
        )
        : null;

    // Prevent selecting a date in the past
    const dateInput =
        document.getElementById('date');

    if (dateInput) {
        const now = new Date();

        now.setMinutes(
            now.getMinutes() -
            now.getTimezoneOffset()
        );

        dateInput.min =
            now.toISOString().slice(0, 10);
    }

    // ===== Booking Form → Telegram =====
    if (bookingForm) {
        bookingForm.addEventListener(
            'submit',
            async function (e) {
                e.preventDefault();

                const name =
                    document.getElementById('name')
                        .value.trim();

                const phone =
                    document.getElementById('phone')
                        .value.trim();

                const serviceSelect =
                    document.getElementById('service');

                const serviceValue =
                    serviceSelect.value;

                const serviceName =
                    serviceSelect.options[
                        serviceSelect.selectedIndex
                    ].text;

                const date =
                    document.getElementById('date')
                        .value;

                const people =
                    document.getElementById('people')
                        .value;

                const message =
                    document.getElementById('message')
                        .value.trim();

                if (
                    !name ||
                    !phone ||
                    !serviceValue ||
                    !date ||
                    !people
                ) {
                    alert(
                        'Please fill in all required fields!'
                    );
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
                    `🎣 Service: ${serviceName}\n` +
                    `📅 Date: ${date}\n` +
                    `👥 People: ${people}\n` +
                    (
                        message
                            ? `💬 Notes: ${message}`
                            : ''
                    );

                try {
                    const res = await fetch(
                        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
                        {
                            method: 'POST',

                            headers: {
                                'Content-Type':
                                    'application/json'
                            },

                            body: JSON.stringify({
                                chat_id:
                                    TELEGRAM_CHAT_ID,

                                text: text
                            })
                        }
                    );

                    const data =
                        await res.json();

                    if (!data.ok) {
                        throw new Error(
                            data.description ||
                            'Telegram error'
                        );
                    }

                    if (successMessage) {
                        successMessage.style.display =
                            'block';
                    }

                    bookingForm.style.display =
                        'none';

                    setTimeout(function () {
                        bookingForm.reset();

                        bookingForm.style.display =
                            'block';

                        if (successMessage) {
                            successMessage.style.display =
                                'none';
                        }
                    }, 4000);

                } catch (err) {
                    console.error(
                        'Error:',
                        err
                    );

                    alert(
                        'Error sending: ' +
                        err.message
                    );

                } finally {
                    if (submitBtn) {
                        submitBtn.disabled =
                            false;

                        submitBtn.textContent =
                            'Submit Request';
                    }
                }
            }
        );
    }

});
