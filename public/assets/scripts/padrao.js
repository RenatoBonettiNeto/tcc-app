let tempomensagem;
export function mensagem(resultado, mensagem) {
    const documento = document.getElementById('mensagem')
    documento.style.display = 'flex';
    documento.style.opacity = '1';
    documento.innerText = mensagem
    if (resultado == "sucesso") {
        documento.style.backgroundColor = '#D4EDDA';
    }
    if (resultado == "erro") {
        documento.style.backgroundColor = '#F8D7DA';
    }
    if (resultado == "alerta") {
        documento.style.backgroundColor = '#FFF3CD';
    }
    if (tempomensagem) clearTimeout(tempomensagem);
    tempomensagem = setTimeout(() => {
        documento.style.opacity = '0';
        setTimeout(() => {
            documento.style.display = 'none';
            document.innerText = '';
        }, 500);
    }, 2000);
}
