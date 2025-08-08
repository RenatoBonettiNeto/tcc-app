const loadHeader = async () => {
    const response = await fetch('./header.html');
    const headerHTML = await response.text();
    document.body.insertAdjacentHTML('afterbegin', headerHTML);
};

loadHeader();

import { voltarLogin } from './padrao.js';
window.voltarLogin = voltarLogin;