import { z } from 'zod';
import { idParam } from './auth';
import { ApiError } from './database';
import { Endpoint, removeById } from './features';

// Tên bảng và cột chỉ đến từ cấu hình trong mã nguồn.
export function collection(config: {
  table:string; path:string; label:string; schema:z.ZodType;
  fields:Record<string,string>; extra?:string; check?:string;
  deletable?:boolean; order?:string;
}): Endpoint[] {
  const { table,path,label,schema,fields,extra='',check='' } = config;
  const cols = Object.entries(fields);
  const select = `SELECT r.id,${cols.map(([key,col])=>`r.[${col}] AS [${key}]`).join(',')}${extra} FROM dbo.${table} r`;
  const read: Endpoint['handle'] = db=>async(_req,res)=>{
    res.json(await db(`${select} ORDER BY ${config.order || 'r.id DESC'}`));
  };
  const save: Endpoint['handle'] = db=>async(req,res)=>{
    const data = schema.parse(req.body) as Record<string,unknown>;
    const id = req.params.id ? idParam.parse(req.params.id) : null;
    const write = id
      ? `UPDATE dbo.${table} SET ${cols.map(([key,col])=>`[${col}]=@${key}`).join(',')} WHERE id=@id;`
      : `INSERT dbo.${table}(${cols.map(([,col])=>'['+col+']').join(',')})
           VALUES(${cols.map(([key])=>'@'+key).join(',')});`;
    const [row] = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
      ${check ? 'IF ('+check+') SELECT 1 AS conflict; ELSE' : ''}
      BEGIN
        ${write}
        ${select} WHERE r.id=${id ? '@id' : 'SCOPE_IDENTITY()'};
      END; COMMIT;`,{...data,id});
    if (row?.conflict) throw new ApiError(409,'Dữ liệu xung đột với bản ghi hiện có');
    if (!row) throw new ApiError(404,'Không tìm thấy dữ liệu');
    res.status(id ? 200 : 201).json(row);
  };
  const routes: Endpoint[] = [
    { method:'get', path, level:'admin', summary:'Danh sách '+label, handle:read },
    { method:'post', path, level:'admin', summary:'Thêm '+label, body:schema, handle:save },
    { method:'put', path:path+'/:id', level:'admin', summary:'Sửa '+label, body:schema, handle:save },
  ];
  if (config.deletable) routes.push({method:'delete',path:path+'/:id',level:'admin',summary:'Xóa '+label,handle:removeById(table)});
  return routes;
}
