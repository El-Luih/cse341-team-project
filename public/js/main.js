const hookTrainsCatalog = async () => {
    const listEl = document.getElementById('trains-list');
    const templateEl = document.getElementById('train-card-template');
    const loadingEl = document.getElementById('trains-loading');
    const errorEl = document.getElementById('trains-error');

    if (!listEl || !templateEl) {
        return;
    }

    try {
        const response = await fetch('/api/trains');
        if (!response.ok) {
            throw new Error(`Failed to load trains (${response.status})`);
        }

        const payload = await response.json();
        const trains = payload.trains || [];
        const fragment = document.createDocumentFragment();

        trains.forEach((train) => {
            const card = templateEl.content.cloneNode(true);
            const imageEl = card.querySelector('[data-field="image"]');

            imageEl.src = train.imageUrl;
            imageEl.alt = train.imageAlt || `${train.name} train`;

            card.querySelector('[data-field="name"]').textContent = train.name;
            card.querySelector('[data-field="operator"]').textContent = train.operator;
            card.querySelector('[data-field="type"]').textContent = train.type;
            card.querySelector('[data-field="speed"]').textContent = `${train.maxSpeedKmh} km/h`;
            card.querySelector('[data-field="seats"]').textContent = `${train.capacity} seats`;
            card.querySelector('[data-field="power"]').textContent = train.powerSource;
            card.querySelector('[data-field="description"]').textContent = train.description;
            card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

            fragment.appendChild(card);
        });

        listEl.replaceChildren(fragment);
        if (loadingEl) {
            loadingEl.hidden = true;
        }
    } catch (error) {
        if (loadingEl) {
            loadingEl.hidden = true;
        }
        if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = 'Unable to load trains right now. Please try again in a moment.';
        }
    }
};

let tripsCatalog = [];
let tripsPagination = null;
let tripsPage = 1;
let tripSearchTimer = null;

const renderTripsCatalog = () => {
    const listEl = document.getElementById('trips-list');
    const templateEl = document.getElementById('trip-card-template');

    if (!listEl || !templateEl) return;

    const fragment = document.createDocumentFragment();
    tripsCatalog.forEach((trip) => {
        const card = templateEl.content.cloneNode(true);
        const root = card.querySelector('.route-card');
        root.classList.add(trip.region);

        card.querySelector('[data-field="name"]').textContent = trip.name;
        card.querySelector('[data-field="region"]').textContent = trip.region;
        card.querySelector('[data-field="startStation"]').textContent = trip.startStation;
        card.querySelector('[data-field="endStation"]').textContent = trip.endStation;
        card.querySelector('[data-field="duration"]').textContent = trip.duration;
        card.querySelector('[data-field="distance"]').textContent = trip.distance;

        const seasonBadge = card.querySelector('[data-field="season"]');
        seasonBadge.textContent = `Best in ${trip.bestSeason}`;
        seasonBadge.classList.add(`season-${trip.bestSeason}`);

        card.querySelector('[data-field="description"]').textContent = trip.description;

        const highlights = card.querySelector('[data-field="highlights"]');
        (trip.highlights || []).forEach((highlight) => {
            const tag = document.createElement('span');
            tag.className = 'highlight-tag';
            tag.textContent = highlight;
            highlights.appendChild(tag);
        });

        const link = card.querySelector('[data-field="link"]');
        link.href = `/trips/${trip.id}`;

        fragment.appendChild(card);
    });

    listEl.replaceChildren(fragment);
};

const loadTripsCatalog = async (page = tripsPage) => {
    const listEl = document.getElementById('trips-list');
    if (!listEl) return;

    const loadingEl = document.getElementById('trips-loading');
    const errorEl = document.getElementById('trips-error');
    const emptyEl = document.getElementById('trips-empty');
    const paginationEl = document.getElementById('trips-pagination');
    const prevEl = document.getElementById('trips-prev');
    const nextEl = document.getElementById('trips-next');
    const pageStatusEl = document.getElementById('trips-page-status');
    const regionSelect = document.getElementById('region-filter');
    const seasonSelect = document.getElementById('season-filter');
    const searchInput = document.getElementById('trip-search');

    tripsPage = page;
    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;

    const params = new URLSearchParams({
        page: String(tripsPage),
        limit: '10',
        sort: 'name',
        order: 'asc',
        region: regionSelect?.value || 'all',
        season: seasonSelect?.value || 'all'
    });

    const searchText = searchInput?.value.trim() || '';
    if (searchText) params.set('q', searchText);

    try {
        const response = await fetch(`/api/trips?${params.toString()}`);
        if (!response.ok) {
            throw new Error(`Failed to load trips (${response.status})`);
        }

        const result = await response.json();
        tripsCatalog = result.data;
        tripsPagination = result.pagination;
        renderTripsCatalog();

        if (loadingEl) loadingEl.hidden = true;
        if (emptyEl) emptyEl.hidden = tripsCatalog.length !== 0;

        if (paginationEl && pageStatusEl && prevEl && nextEl) {
            const hasResults = tripsPagination.totalPages > 0;
            paginationEl.hidden = !hasResults;
            pageStatusEl.textContent = `Page ${tripsPagination.page} of ${tripsPagination.totalPages}`;
            prevEl.disabled = !tripsPagination.hasPreviousPage;
            nextEl.disabled = !tripsPagination.hasNextPage;
        }
    } catch (error) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = 'Unable to load trips right now. Please try again in a moment.';
        }
    }
};

const hookTripsCatalog = () => {
    const listEl = document.getElementById('trips-list');
    if (!listEl) return;

    const regionSelect = document.getElementById('region-filter');
    const seasonSelect = document.getElementById('season-filter');
    const searchInput = document.getElementById('trip-search');
    const prevEl = document.getElementById('trips-prev');
    const nextEl = document.getElementById('trips-next');

    regionSelect?.addEventListener('change', () => loadTripsCatalog(1));
    seasonSelect?.addEventListener('change', () => loadTripsCatalog(1));
    searchInput?.addEventListener('input', () => {
        window.clearTimeout(tripSearchTimer);
        tripSearchTimer = window.setTimeout(() => loadTripsCatalog(1), 300);
    });
    prevEl?.addEventListener('click', () => {
        if (tripsPagination?.hasPreviousPage) loadTripsCatalog(tripsPage - 1);
    });
    nextEl?.addEventListener('click', () => {
        if (tripsPagination?.hasNextPage) loadTripsCatalog(tripsPage + 1);
    });

    loadTripsCatalog(1);
};

const renderTripSchedules = (schedules) => {
    const listEl = document.getElementById('trip-schedules');
    if (!listEl) return;

    const fragment = document.createDocumentFragment();

    schedules.forEach((schedule) => {
        const card = document.createElement('div');
        card.className = 'schedule-card';

        const times = document.createElement('div');
        times.className = 'schedule-times';

        const departure = document.createElement('div');
        departure.className = 'time-block';
        departure.innerHTML = '<span class="time-label">Departs</span>';
        const departureTime = document.createElement('span');
        departureTime.className = 'time-value';
        departureTime.textContent = schedule.departureTime;
        departure.appendChild(departureTime);

        const arrow = document.createElement('span');
        arrow.className = 'time-arrow';
        arrow.textContent = '→';

        const arrival = document.createElement('div');
        arrival.className = 'time-block';
        arrival.innerHTML = '<span class="time-label">Arrives</span>';
        const arrivalTime = document.createElement('span');
        arrivalTime.className = 'time-value';
        arrivalTime.textContent = schedule.arrivalTime;
        arrival.appendChild(arrivalTime);

        times.append(departure, arrow, arrival);

        const days = document.createElement('div');
        days.className = 'schedule-days';
        (schedule.daysOfWeek || []).forEach((day) => {
            const badge = document.createElement('span');
            badge.className = 'day-badge';
            badge.textContent = day.substring(0, 3);
            days.appendChild(badge);
        });

        const link = document.createElement('a');
        link.className = 'book-btn';
        link.href = `/trips/bookings/schedule/${schedule.id}`;
        link.textContent = 'Book Now';

        card.append(times, days, link);
        fragment.appendChild(card);
    });

    listEl.replaceChildren(fragment);
};

const loadTripSchedules = async (month) => {
    const monthsContainer = document.getElementById('schedule-months');
    const listEl = document.getElementById('trip-schedules');
    if (!monthsContainer || !listEl) return;

    const loadingEl = document.getElementById('schedules-loading');
    const errorEl = document.getElementById('schedules-error');
    const emptyEl = document.getElementById('schedules-empty');
    const tripId = monthsContainer.dataset.tripId;
    const url = month
        ? `/api/trips/${encodeURIComponent(tripId)}/schedules?month=${encodeURIComponent(month)}`
        : `/api/trips/${encodeURIComponent(tripId)}/schedules`;

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;

    try {
        const response = await fetch(url);
        if (response.status === 404) {
            listEl.replaceChildren();
            if (loadingEl) loadingEl.hidden = true;
            if (emptyEl) {
                const monthName = month
                    ? monthsContainer.querySelector(`[data-month="${month}"]`)?.textContent
                    : null;
                emptyEl.textContent = monthName
                    ? `No schedules are available for ${monthName}.`
                    : 'No schedules are available for this trip.';
                emptyEl.hidden = false;
            }
            return;
        }
        if (!response.ok) {
            throw new Error(`Failed to load schedules (${response.status})`);
        }

        const schedules = await response.json();
        renderTripSchedules(schedules);
        if (loadingEl) loadingEl.hidden = true;
    } catch (error) {
        listEl.replaceChildren();
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = 'Unable to load schedules right now. Please try again.';
        }
    }
};

const hookTripSchedules = () => {
    const monthsContainer = document.getElementById('schedule-months');
    if (!monthsContainer) return;

    monthsContainer.addEventListener('click', (event) => {
        const button = event.target.closest('[data-month]');
        if (!button) return;

        monthsContainer.querySelectorAll('[data-month]').forEach((monthButton) => {
            monthButton.classList.toggle('active', monthButton === button);
            monthButton.setAttribute('aria-pressed', String(monthButton === button));
        });

        loadTripSchedules(button.dataset.month);
    });

    loadTripSchedules();
};

const hookBookingsAdmin = async () => {
    const listEl = document.getElementById('bookings-list');
    const templateEl = document.getElementById('booking-row-template');
    if (!listEl || !templateEl) return;

    const loadingEl = document.getElementById('bookings-loading');
    const errorEl = document.getElementById('bookings-error');
    const emptyEl = document.getElementById('bookings-empty');
    const tableWrap = document.getElementById('bookings-table-wrap');

    try {
        const response = await fetch('/api/bookings');
        if (!response.ok) {
            throw new Error(`Failed to load bookings (${response.status})`);
        }

        const bookings = await response.json();
        const fragment = document.createDocumentFragment();

        bookings.forEach((booking) => {
            const row = templateEl.content.cloneNode(true);
            row.querySelector('[data-field="reference"]').textContent = booking.id;
            row.querySelector('[data-field="created"]').textContent = new Date(booking.createdAt).toLocaleDateString();
            row.querySelector('[data-field="trip"]').textContent = booking.tripId;
            row.querySelector('[data-field="schedule"]').textContent = booking.scheduleId;
            row.querySelector('[data-field="ticket"]').textContent = booking.ticketClass;
            row.querySelector('[data-field="day"]').textContent = booking.selectedDay;
            row.querySelector('[data-field="passengers"]').textContent = (booking.passengers || [])
                .map((passenger) => `${passenger.firstName} ${passenger.lastName} (${passenger.email})`)
                .join(', ');
            fragment.appendChild(row);
        });

        listEl.replaceChildren(fragment);
        if (tableWrap) tableWrap.hidden = bookings.length === 0;
        if (emptyEl) emptyEl.hidden = bookings.length !== 0;
        if (loadingEl) loadingEl.hidden = true;
    } catch (error) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = 'Unable to load bookings right now. Please try again.';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    hookTrainsCatalog();
    hookTripsCatalog();
    hookTripSchedules();
    hookBookingsAdmin();
});