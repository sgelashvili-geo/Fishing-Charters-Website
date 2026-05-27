document.addEventListener('DOMContentLoaded', function() {
    console.log('The document has been loaded!');
    
    // ===== Hero Button Click =====
    const heroButton = document.getElementById('heroButton');
    if (heroButton) {
        heroButton.addEventListener('click', function() {
            document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
        });
    }

    // ===== Gallery Filter Functionality =====
    const filterBtns = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const filterValue = this.getAttribute('data-filter');

            // Update active button
            filterBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            // Filter gallery items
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

    // ===== Booking Form Submission =====
    const bookingForm = document.getElementById('bookingForm');
    const successMessage = document.getElementById('successMessage');

    if (bookingForm) {
        bookingForm.addEventListener('submit', function(e) {
            e.preventDefault();

            // Get form values
            const name = document.getElementById('name').value;
            const phone = document.getElementById('phone').value;
            const service = document.getElementById('service').value;
            const date = document.getElementById('date').value;
            const people = document.getElementById('people').value;
            const message = document.getElementById('message').value;

            // Validate form
            if (!name || !phone || !service || !date || !people) {
                alert('Please fill in all required fields!');
                return;
            }

            // Show success message
            successMessage.style.display = 'block';
            bookingForm.style.display = 'none';

            // Log form data (in real app, send to server)
            console.log('Booking Request:', {
                name: name,
                phone: phone,
                service: service,
                date: date,
                people: people,
                message: message
            });

            // Reset after 3 seconds
            setTimeout(function() {
                bookingForm.reset();
                bookingForm.style.display = 'block';
                successMessage.style.display = 'none';
            }, 3000);
        });
    }

    // ===== Smooth Scrolling for Navigation Links =====
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href !== '#') {
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({
                        behavior: 'smooth'
                    });
                }
            }
        });
    });
});
