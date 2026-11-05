import QRCode from 'qrcode';
import { writeFile } from 'node:fs/promises';
for (const [name,url] of Object.entries({research:'https://www.mercor.com/apex/',careers:'https://www.mercor.com/neurips/#roles'})) {
  await writeFile(`public/brand/qr-${name}.svg`,await QRCode.toString(url,{type:'svg',errorCorrectionLevel:'M',margin:4,color:{dark:'#18142fff',light:'#ffffffff'}}));
}
