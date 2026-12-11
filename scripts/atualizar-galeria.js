/* ============================================================
   atualizar-galeria.js
   - Renomeia fotos automaticamente (com prefixo 01-, 02-...)
   - Ordena por data de modificação (mais antiga primeiro)
   - Regenera dados/galerias.json
   ============================================================ */

const fs = require('fs');
const path = require('path');

const DIR_GALERIAS = path.join(__dirname, '..', 'img', 'galerias');
const ARQ_SAIDA = path.join(__dirname, '..', 'dados', 'galerias.json');
const ARQ_SAIDA_JS = path.join(__dirname, '..', 'dados', 'galerias-data.js');

const EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];

const args = process.argv.slice(2);
let ORDEM = 'date';
args.forEach(function (a) {
    if (a.indexOf('--sort=') === 0) {
        ORDEM = a.split('=')[1];
    }
});

function jaTemPrefixo(nome) {
    return /^\d{2,}-/.test(nome);
}

function slugify(nomeSemExt) {
    return nomeSemExt
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
}

function numeroComZero(n) {
    return String(n).padStart(2, '0');
}

// ------------------------------------------------------------
// Processa uma pasta: renomeia + retorna lista final
// ------------------------------------------------------------
function processarPasta(pasta) {
    const caminhoPasta = path.join(DIR_GALERIAS, pasta);

    if (!fs.existsSync(caminhoPasta)) {
        return { finais: [], renomeados: [] };
    }

    const todos = fs.readdirSync(caminhoPasta).filter(function (f) {
        try {
            return EXTS.includes(path.extname(f).toLowerCase());
        } catch (e) {
            return false;
        }
    });

    if (todos.length === 0) {
        return { finais: [], renomeados: [] };
    }

    const comPrefixo = [];
    const semPrefixo = [];

    todos.forEach(function (nome) {
        if (jaTemPrefixo(nome)) {
            comPrefixo.push(nome);
        } else {
            semPrefixo.push(nome);
        }
    });

    let maiorNumero = 0;
    comPrefixo.forEach(function (nome) {
        const n = parseInt(nome.slice(0, 2), 10);
        if (!isNaN(n) && n > maiorNumero) maiorNumero = n;
    });

    const semPrefixoInfo = semPrefixo.map(function (nome) {
        try {
            const full = path.join(caminhoPasta, nome);
            const stat = fs.statSync(full);
            return { nome: nome, mtime: stat.mtimeMs };
        } catch (e) {
            return { nome: nome, mtime: 0 };
        }
    });

    if (ORDEM === 'name') {
        semPrefixoInfo.sort(function (a, b) {
            return a.nome.localeCompare(b.nome, 'pt-BR');
        });
    } else if (ORDEM === 'date-desc') {
        semPrefixoInfo.sort(function (a, b) { return b.mtime - a.mtime; });
    } else {
        semPrefixoInfo.sort(function (a, b) { return a.mtime - b.mtime; });
    }

    let contador = maiorNumero;
    const renomeados = [];

    semPrefixoInfo.forEach(function (info) {
        contador++;
        const ext = path.extname(info.nome).toLowerCase();
        const base = path.basename(info.nome, ext);
        const slug = slugify(base) || 'foto';
        const novoNome = numeroComZero(contador) + '-' + slug + ext;

        const caminhoAntigo = path.join(caminhoPasta, info.nome);
        const caminhoNovo = path.join(caminhoPasta, novoNome);

        try {
            fs.renameSync(caminhoAntigo, caminhoNovo);
            renomeados.push({ de: info.nome, para: novoNome });
        } catch (e) {
            console.log('     ERRO ao renomear: ' + info.nome);
        }
    });

    const finais = fs.readdirSync(caminhoPasta).filter(function (f) {
        try {
            return EXTS.includes(path.extname(f).toLowerCase());
        } catch (e) {
            return false;
        }
    });

    finais.sort(function (a, b) {
        const na = parseInt(a.slice(0, 2), 10);
        const nb = parseInt(b.slice(0, 2), 10);
        if (isNaN(na) || isNaN(nb)) return a.localeCompare(b);
        return na - nb;
    });

    return { finais: finais, renomeados: renomeados };
}

function nomeAmigavel(arquivo) {
    return path
        .parse(arquivo)
        .name
        .replace(/^\d+-/, '')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
}

// ------------------------------------------------------------
// Main
// ------------------------------------------------------------
function main() {
    if (!fs.existsSync(DIR_GALERIAS)) {
        console.error('Pasta nao encontrada: ' + DIR_GALERIAS);
        process.exit(1);
    }

    console.log('');
    console.log('=============================================');
    console.log('  Organizador de Galeria  --  Vetec');
    console.log('=============================================');
    console.log('  Ordem: ' + ORDEM);
    console.log('');

    const pastas = fs.readdirSync(DIR_GALERIAS, { withFileTypes: true })
        .filter(function (d) { return d.isDirectory(); })
        .map(function (d) { return d.name; })
        .sort();

    const resultado = {};
    let totalRenomeados = 0;

    pastas.forEach(function (pasta) {
        let ret;

        try {
            ret = processarPasta(pasta);
        } catch (e) {
            console.log('  [' + pasta + '] ERRO: ' + e.message);
            resultado[pasta] = [];
            return;
        }

        // Blindagem contra retorno inválido
        if (!ret || !ret.finais || !Array.isArray(ret.finais) || ret.finais.length === 0) {
            console.log('  [' + pasta + '] vazia');
            resultado[pasta] = [];
            return;
        }

        if (ret.renomeados && ret.renomeados.length > 0) {
            console.log('  [' + pasta + ']  ' + ret.renomeados.length + ' renomeada(s):');
            ret.renomeados.forEach(function (r) {
                console.log('     ' + r.de + '  ->  ' + r.para);
            });
            totalRenomeados += ret.renomeados.length;
        } else {
            console.log('  [' + pasta + ']  ' + ret.finais.length + ' foto(s), nenhuma renomeacao');
        }

        resultado[pasta] = ret.finais.map(function (arquivo) {
            return {
                src: 'img/galerias/' + pasta + '/' + arquivo,
                alt: nomeAmigavel(arquivo)
            };
        });
    });

    // Salva JSON e fallback JS (funciona tambem em file://)
    const dirSaida = path.dirname(ARQ_SAIDA);
    if (!fs.existsSync(dirSaida)) fs.mkdirSync(dirSaida, { recursive: true });
    const jsonTexto = JSON.stringify(resultado, null, 2);
    fs.writeFileSync(ARQ_SAIDA, jsonTexto, 'utf-8');
    fs.writeFileSync(ARQ_SAIDA_JS, 'window.VETEC_GALERIAS = ' + jsonTexto + ';\n', 'utf-8');

    console.log('');
    console.log('---------------------------------------------');
    console.log('  Total renomeadas: ' + totalRenomeados);
    console.log('  JSON atualizado:  ' + ARQ_SAIDA);
    console.log('  JS atualizado:    ' + ARQ_SAIDA_JS);
    console.log('=============================================');
    console.log('');
}

main();