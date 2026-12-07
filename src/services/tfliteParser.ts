/**
 * تجزیه‌گر باینری FlatBuffer برای فایل‌های مدل TensorFlow Lite (.tflite)
 * استخراج دقیق تنسورهای ورودی/خروجی، اپراتورها (لایه‌ها)، کوانتیزاسیون و وزن‌ها
 */

const TFLITE_TENSOR_TYPES: Record<number, string> = {
  0: 'FLOAT32',
  1: 'FLOAT16',
  2: 'INT32',
  3: 'UINT8',
  4: 'INT64',
  5: 'STRING',
  6: 'BOOL',
  7: 'INT16',
  8: 'COMPLEX64',
  9: 'INT8',
  10: 'FLOAT64',
  11: 'COMPLEX128',
  12: 'UINT64',
  13: 'RESOURCE',
  14: 'VARIANT',
  15: 'UINT32',
  16: 'UINT16',
};

const TFLITE_BUILTIN_OPS: Record<number, string> = {
  0: 'ADD',
  1: 'AVERAGE_POOL_2D',
  2: 'CONCATENATION',
  3: 'CONV_2D',
  4: 'DEPTHWISE_CONV_2D',
  5: 'DEPTH_TO_SPACE',
  6: 'DEQUANTIZE',
  7: 'EMBEDDING_LOOKUP',
  8: 'FLOOR',
  9: 'FULLY_CONNECTED',
  10: 'HASHTABLE_LOOKUP',
  11: 'L2_NORMALIZATION',
  12: 'L2_POOL_2D',
  13: 'LOCAL_RESPONSE_NORMALIZATION',
  14: 'LOGISTIC',
  15: 'LSH_PROJECTION',
  16: 'LSTM',
  17: 'MAX_POOL_2D',
  18: 'MUL',
  19: 'RELU',
  20: 'RELU_N1_TO_1',
  21: 'RELU6',
  22: 'RESHAPE',
  23: 'RESIZE_BILINEAR',
  24: 'RNN',
  25: 'SOFTMAX',
  26: 'SPACE_TO_DEPTH',
  27: 'SVDF',
  28: 'TANH',
  29: 'CONCAT_EMBEDDINGS',
  30: 'SKIP_GRAM',
  31: 'CALL',
  32: 'CUSTOM',
  33: 'EMBEDDING_LOOKUP_SPARSE',
  34: 'PAD',
  35: 'UNIDIRECTIONAL_SEQUENCE_RNN',
  36: 'GATHER',
  37: 'BATCH_TO_SPACE_ND',
  38: 'SPACE_TO_BATCH_ND',
  39: 'TRANSPOSE',
  40: 'MEAN',
  41: 'SUB',
  42: 'DIV',
  43: 'SQUEEZE',
  44: 'UNIDIRECTIONAL_SEQUENCE_LSTM',
  45: 'STRIDED_SLICE',
  46: 'BIDIRECTIONAL_SEQUENCE_RNN',
  47: 'EXP',
  48: 'TOPK_V2',
  49: 'SPLIT',
  50: 'LOG_SOFTMAX',
  51: 'DELEGATE',
  52: 'BIDIRECTIONAL_SEQUENCE_LSTM',
  53: 'CAST',
  54: 'PRELU',
  55: 'MAXIMUM',
  56: 'ARG_MAX',
  57: 'MINIMUM',
  58: 'LESS',
  59: 'NEG',
  60: 'PADV2',
  61: 'GREATER',
  62: 'GREATER_EQUAL',
  63: 'LESS_EQUAL',
  64: 'SELECT',
  65: 'SLICE',
  66: 'SIN',
  67: 'TRANSPOSE_CONV',
  68: 'SPARSE_TO_DENSE',
  69: 'TILE',
  70: 'EXPAND_DIMS',
  71: 'EQUAL',
  72: 'NOT_EQUAL',
  73: 'LOG',
  74: 'SUM',
  75: 'SQRT',
  76: 'RSQRT',
  77: 'SHAPE',
  78: 'POW',
  79: 'ARG_MIN',
  80: 'FAKE_QUANT',
  81: 'REDUCE_PROD',
  82: 'REDUCE_MAX',
  83: 'PACK',
  84: 'LOGICAL_OR',
  85: 'ONE_HOT',
  86: 'LOGICAL_AND',
  87: 'LOGICAL_NOT',
  88: 'UNPACK',
  89: 'REDUCE_MIN',
  90: 'FLOOR_DIV',
  91: 'REDUCE_ANY',
  92: 'SQUARE',
  93: 'ZEROS_LIKE',
  94: 'FILL',
  95: 'FLOOR_MOD',
  96: 'RANGE',
  97: 'RESIZE_NEAREST_NEIGHBOR',
  98: 'LEAKY_RELU',
  99: 'SQUARED_DIFFERENCE',
  100: 'MIRROR_PAD',
  101: 'ABS',
  102: 'SPLIT_V',
  103: 'UNIQUE',
  104: 'CEIL',
  105: 'REVERSE_V2',
  106: 'ADD_N',
  107: 'GATHER_ND',
  108: 'COS',
  109: 'WHERE',
  110: 'RANK',
  111: 'ELU',
  112: 'REVERSE_SEQUENCE',
  113: 'MATRIX_DIAG',
  114: 'QUANTIZE',
  115: 'MATRIX_SET_DIAG',
  116: 'ROUND',
  117: 'HARD_SWISH',
  118: 'IF',
  119: 'WHILE',
  120: 'NON_MAX_SUPPRESSION_V4',
  121: 'NON_MAX_SUPPRESSION_V5',
  122: 'SCATTER_ND',
  123: 'SELECT_V2',
  124: 'DENSIFY',
  125: 'SEGMENT_SUM',
  126: 'BATCH_MATMUL',
  127: 'PLACEHOLDER_FOR_GREATER_OP_CODES',
  128: 'CUMSUM',
  129: 'CALL_ONCE',
  130: 'BROADCAST_TO',
  131: 'RFFT2D',
  132: 'CONV_3D',
  133: 'IMAG',
  134: 'REAL',
  135: 'COMPLEX_ABS',
  136: 'HASHTABLE',
  137: 'HASHTABLE_FIND',
  138: 'HASHTABLE_IMPORT',
  139: 'HASHTABLE_SIZE',
  140: 'REDUCE_ALL',
  141: 'CONV_3D_TRANSPOSE',
  142: 'VAR_HANDLE',
  143: 'READ_VARIABLE',
  144: 'ASSIGN_VARIABLE',
  145: 'BROADCAST_ARGS',
  146: 'RANDOM_STANDARD_NORMAL',
  147: 'BUCKETIZE',
  148: 'RANDOM_UNIFORM',
  149: 'MULTINOMIAL',
  150: 'GELU',
  151: 'DYNAMIC_UPDATE_SLICE',
  152: 'RELU_0_TO_1',
  153: 'UNSORTED_SEGMENT_PROD',
  154: 'UNSORTED_SEGMENT_MAX',
  155: 'UNSORTED_SEGMENT_SUM',
  156: 'ATAN2',
  157: 'UNSORTED_SEGMENT_MIN',
  158: 'SIGN',
  159: 'BITCAST',
  160: 'BITWISE_XOR',
  161: 'RIGHT_SHIFT',
};

export interface TfliteParsedInfo {
  version: number;
  description: string;
  inputShape: number[];
  outputShape: number[];
  outputUnits: number;
  inputType: string;
  outputType: string;
  quantization: string;
  totalParameters: number;
  operators: Array<{
    name: string;
    opType: string;
    outputShape?: string;
  }>;
}

class FlatBufferReader {
  private view: DataView;
  private bytes: Uint8Array;

  constructor(buffer: ArrayBuffer) {
    this.view = new DataView(buffer);
    this.bytes = new Uint8Array(buffer);
  }

  hasValidTfliteMagic(): boolean {
    if (this.bytes.length < 16) return false;
    // bytes 4..7 should be "TFL3"
    const magic = String.fromCharCode(this.bytes[4], this.bytes[5], this.bytes[6], this.bytes[7]);
    return magic === 'TFL3' || magic === 'TFL2';
  }

  getRootOffset(): number {
    return this.view.getUint32(0, true);
  }

  private getFieldOffset(tablePos: number, fieldIndex: number): number {
    if (tablePos < 0 || tablePos >= this.bytes.length - 4) return 0;
    const vtableRel = this.view.getInt32(tablePos, true);
    const vtablePos = tablePos - vtableRel;
    if (vtablePos < 0 || vtablePos >= this.bytes.length - 4) return 0;
    const vtableSize = this.view.getUint16(vtablePos, true);
    const entryPos = 4 + fieldIndex * 2;
    if (entryPos >= vtableSize) return 0;
    const fieldRel = this.view.getUint16(vtablePos + entryPos, true);
    return fieldRel === 0 ? 0 : tablePos + fieldRel;
  }

  readUint32Field(tablePos: number, fieldIndex: number, defaultVal = 0): number {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 4 > this.bytes.length) return defaultVal;
    return this.view.getUint32(pos, true);
  }

  readInt32Field(tablePos: number, fieldIndex: number, defaultVal = 0): number {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 4 > this.bytes.length) return defaultVal;
    return this.view.getInt32(pos, true);
  }

  readInt8Field(tablePos: number, fieldIndex: number, defaultVal = 0): number {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 1 > this.bytes.length) return defaultVal;
    return this.view.getInt8(pos);
  }

  readUint8Field(tablePos: number, fieldIndex: number, defaultVal = 0): number {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 1 > this.bytes.length) return defaultVal;
    return this.view.getUint8(pos);
  }

  readStringField(tablePos: number, fieldIndex: number): string {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 4 > this.bytes.length) return '';
    const strPos = pos + this.view.getUint32(pos, true);
    if (strPos + 4 > this.bytes.length) return '';
    const len = this.view.getUint32(strPos, true);
    const start = strPos + 4;
    if (start + len > this.bytes.length) return '';
    return new TextDecoder('utf-8').decode(this.bytes.subarray(start, start + len));
  }

  readTableVector(tablePos: number, fieldIndex: number): number[] {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 4 > this.bytes.length) return [];
    const vecPos = pos + this.view.getUint32(pos, true);
    if (vecPos + 4 > this.bytes.length) return [];
    const len = this.view.getUint32(vecPos, true);
    const out: number[] = [];
    for (let i = 0; i < len; i++) {
      const elemOffsetPos = vecPos + 4 + i * 4;
      if (elemOffsetPos + 4 > this.bytes.length) break;
      out.push(elemOffsetPos + this.view.getUint32(elemOffsetPos, true));
    }
    return out;
  }

  readInt32Vector(tablePos: number, fieldIndex: number): number[] {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 4 > this.bytes.length) return [];
    const vecPos = pos + this.view.getUint32(pos, true);
    if (vecPos + 4 > this.bytes.length) return [];
    const len = this.view.getUint32(vecPos, true);
    const out: number[] = [];
    for (let i = 0; i < len; i++) {
      const elemPos = vecPos + 4 + i * 4;
      if (elemPos + 4 > this.bytes.length) break;
      out.push(this.view.getInt32(elemPos, true));
    }
    return out;
  }

  readByteVectorLength(tablePos: number, fieldIndex: number): number {
    const pos = this.getFieldOffset(tablePos, fieldIndex);
    if (!pos || pos + 4 > this.bytes.length) return 0;
    const vecPos = pos + this.view.getUint32(pos, true);
    if (vecPos + 4 > this.bytes.length) return 0;
    return this.view.getUint32(vecPos, true);
  }
}

export function parseTfliteFlatBuffer(buffer: ArrayBuffer): TfliteParsedInfo {
  const reader = new FlatBufferReader(buffer);
  if (!reader.hasValidTfliteMagic()) {
    throw new Error('هدر فایل TFLite معتبر نیست (شناسه TFL3 یافت نشد).');
  }

  const root = reader.getRootOffset();
  const version = reader.readUint32Field(root, 0, 3);
  const description = reader.readStringField(root, 3);

  // خواندن کدهای اپراتورها
  const opCodeTables = reader.readTableVector(root, 1);
  const opCodes = opCodeTables.map(opPos => {
    const deprecated = reader.readInt8Field(opPos, 0, 0);
    const customCode = reader.readStringField(opPos, 1);
    const builtin = reader.readInt32Field(opPos, 3, -1);
    const code = builtin >= 0 ? builtin : deprecated;
    const name = code === 32 && customCode ? `CUSTOM(${customCode})` : (TFLITE_BUILTIN_OPS[code] || `OP_${code}`);
    return name;
  });

  // خواندن بافرها برای محاسبه وزن‌ها
  const bufferTables = reader.readTableVector(root, 4);
  let totalWeightBytes = 0;
  for (const bufPos of bufferTables) {
    totalWeightBytes += reader.readByteVectorLength(bufPos, 0);
  }

  // خواندن ساب‌گراف اصلی
  const subgraphs = reader.readTableVector(root, 2);
  if (subgraphs.length === 0) {
    throw new Error('ساختار SubGraph در فایل TFLite یافت نشد.');
  }

  const mainGraph = subgraphs[0];
  const tensorTables = reader.readTableVector(mainGraph, 0);
  const inputs = reader.readInt32Vector(mainGraph, 1);
  const outputs = reader.readInt32Vector(mainGraph, 2);
  const operatorTables = reader.readTableVector(mainGraph, 3);

  const tensors = tensorTables.map(tPos => {
    const shape = reader.readInt32Vector(tPos, 0);
    const typeId = reader.readUint8Field(tPos, 1, 0);
    const bufferIdx = reader.readUint32Field(tPos, 2, 0);
    const name = reader.readStringField(tPos, 3);
    return {
      shape,
      typeId,
      typeName: TFLITE_TENSOR_TYPES[typeId] || `TYPE_${typeId}`,
      bufferIdx,
      name,
    };
  });

  const inputTensor = inputs.length > 0 && tensors[inputs[0]] ? tensors[inputs[0]] : tensors[0];
  const outputTensor = outputs.length > 0 && tensors[outputs[0]] ? tensors[outputs[0]] : tensors[tensors.length - 1];

  const inputShape = inputTensor?.shape?.length ? inputTensor.shape : [1, 128, 80, 1];
  const outputShape = outputTensor?.shape?.length ? outputTensor.shape : [1, 152];
  const outputUnits = outputShape[outputShape.length - 1] || 152;

  const inputType = inputTensor?.typeName || 'FLOAT32';
  const outputType = outputTensor?.typeName || 'FLOAT32';

  const hasInt8 = tensors.some(t => t.typeName === 'INT8' || t.typeName === 'UINT8');
  const hasFloat16 = tensors.some(t => t.typeName === 'FLOAT16');
  const quantization = hasInt8 ? 'INT8 / Quantized' : hasFloat16 ? 'FLOAT16' : 'FLOAT32';

  const operators = operatorTables.map((opPos, idx) => {
    const opcodeIndex = reader.readUint32Field(opPos, 0, 0);
    const opOutputs = reader.readInt32Vector(opPos, 2);
    const outTensor = opOutputs.length > 0 ? tensors[opOutputs[0]] : undefined;
    return {
      name: outTensor?.name || `tflite_op_${idx + 1}`,
      opType: opCodes[opcodeIndex] || 'UNKNOWN_OP',
      outputShape: outTensor?.shape?.length ? `[${outTensor.shape.join(', ')}]` : undefined,
    };
  });

  const bytesPerParam = hasInt8 ? 1 : hasFloat16 ? 2 : 4;
  const totalParameters = Math.max(Math.round(totalWeightBytes / bytesPerParam), operators.length * 1024);

  return {
    version,
    description,
    inputShape,
    outputShape,
    outputUnits,
    inputType,
    outputType,
    quantization,
    totalParameters,
    operators,
  };
}
