<template>
  <div class="tz-docs">
    <div>
      <h4>Hình ảnh (tối đa 3)</h4>
      <el-upload
        action="#"
        list-type="picture-card"
        :auto-upload="false"
        multiple
        :limit="3"
        accept=".jpg,.jpeg,.png"
        :on-change="setImages"
        :on-remove="setImages"
        :on-exceed="() => $message.warning('Tối đa 3 hình')"
      >
        <i class="el-icon-plus" />
      </el-upload>
    </div>
    <div>
      <h4>File ghi âm</h4>
      <el-upload
        action="#"
        :auto-upload="false"
        accept=".mp3"
        :file-list="mp3"
        :on-change="(f) => (mp3 = [f])"
        :on-remove="() => (mp3 = [])"
      >
        <el-button size="small" type="primary">Chọn file</el-button>
      </el-upload>
    </div>
    <div>
      <h4>File PDF</h4>
      <el-upload
        action="#"
        :auto-upload="false"
        accept=".pdf"
        :file-list="pdf"
        :on-change="(f) => (pdf = [f])"
        :on-remove="() => (pdf = [])"
      >
        <el-button size="small" type="primary">Chọn file</el-button>
      </el-upload>
    </div>
  </div>
</template>

<script>
export default {
  name: 'TicketZaloTaiLieuUpload',
  data() {
    return { images: [], mp3: [], pdf: [] }
  },
  methods: {
    setImages(file, list) {
      this.images = list
    },
    getFields() {
      const fields = { imageFiles: this.images.map((f) => f.raw) }
      if (this.mp3.length) fields.mp3Files = this.mp3[0].raw
      if (this.pdf.length) fields.pdfFiles = this.pdf[0].raw
      return fields
    }
  }
}
</script>
