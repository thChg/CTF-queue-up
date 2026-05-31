const express = require("express");
const { z } = require("zod");
const { URL } = require("url");

const app = express();
const port = process.env.PORT;
// Thêm extended option để đảm bảo express có thể xử lý các kiểu dữ liệu phức tạp hơn.
app.use(express.urlencoded({ extended: true }));

// Redirect to queue page
app.get("/", (req, res) => {
  res.redirect(process.env.QUEUE_SERVER_URL);
});

// Tự động kiểm tra xem đây có phải là chuỗi hay không, hoặc có đúng định dạng UUID hay không.
const uuidSchema = z.string().uuid({ message: "Invalid UUID format" });

app.post("/", async function (req, res) {
  let uuid;
  try {
    // Hàm parse() sẽ tự động ném lỗi (throw) nếu req.body.uuid là mảng, object, hoặc không phải định dạng UUID.
    uuid = uuidSchema.parse(req.body.uuid);
  } catch (error) {
    console.error("[SECURITY WARNING] Invalid UUID detected:", error.errors);
    res.redirect(process.env.QUEUE_SERVER_URL);
    return;
  }

  // Sử dụng class URL thay vì nối chuỗi trực tiếp (String Template)
  let requestUrl;
  try {
    const baseUrl = new URL(`http://queue:${process.env.QUEUE_SERVER_PORT}`);
    // Gán pathname để đảm bảo mọi ký tự đặc biệt (như ?, /, &) đều bị mã hóa.
    baseUrl.pathname = `/api/${uuid}/status`;
    requestUrl = baseUrl.toString();
  } catch (error) {
    console.error("[SERVER ERROR] Failed to construct URL:", error);
    res.redirect(process.env.QUEUE_SERVER_URL);
    return;
  }

  try {
    const response = await fetch(requestUrl, {
      headers: new Headers({
        Authorization: "Bearer " + process.env.ADMIN_SECRET,
      }),
    });

    const result = await response.text();

    if (result === "true") {
      console.log("Gave flag to UUID " + uuid);
      res.send(process.env.FLAG);
    } else {
      res.redirect(process.env.QUEUE_SERVER_URL);
    }
  } catch (error) {
    console.error("[FETCH ERROR]:", error);
    res.redirect(process.env.QUEUE_SERVER_URL);
  }
});

app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});
