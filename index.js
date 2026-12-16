import express from "express";
import cors from "cors";
import multer from "multer";
import { v4 as uuidv4 } from "uuid"
import path from "path";
import fs from "fs";
// import ffmpeg from "fluent-ffmpeg";
import {exec} from "child_process"; // watch it.. this is used to run command line commands from node.js
import { stderr, stdout } from "process"


const app = express();
app.use(cors(
    {
        origin: ["http://localhost:3000", "http://localhost:5173"],
        credentials: true,
    }
));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static("uploads")); // Serve uploaded files statically

app.use((req, res, next) => {
//   res.setHeader("Access-Control-Allow-Origin", "*"); // Watch It..
//   res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Origin, X-Requested-With, Accept");
  next();
});

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "./uploads");   
  },
  filename: function (req, file, cb) {
    cb(null, file.fieldname + "-" + uuidv4() +  path.extname(file.originalname)); // Append extension
  }
});

// Multer Configuration

const upload = multer({ storage: storage });

app.get("/", (req, res) => {
  res.send("Hello World!, Welcome to the Video Streaming POC!");
});

app.post("/upload", upload.single("file"), (req, res) => {
  console.log("File uploaded successfully!");
  const lessonId = uuidv4(); // Generate a unique lesson ID
  const videoPath = req.file.path; // Get the path of the uploaded video file
  const outputPath = `./uploads/courses/${lessonId}`; // Define the output path for the converted video
  const hlsPath = `${outputPath}/index.m3u8`; // Define the path for the HLS playlist file
  console.log("hlsPath", hlsPath);
  
  if(!fs.existsSync(outputPath)) {
    fs.mkdirSync(outputPath, { recursive: true }); // Create the output directory if it doesn't exist
  }

//   ffmpeg

  const ffmpegCommand = `ffmpeg -i ${videoPath} -codec:v libx264 -codec:a aac -hls_time 10 -hls_playlist_type vod -hls_segment_filename "${outputPath}/segment%03d.ts" -start_number 0 ${hlsPath}`;

  exec(ffmpegCommand, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error executing ffmpeg command: ${error.message}`);
      return res.status(500).json({ error: "Error converting video to HLS format" });
    }
    console.log(`ffmpeg stdout: ${stdout}`);
    console.error(`ffmpeg stderr: ${stderr}`);

    const videoUrl = `http://localhost:8000/uploads/courses/${lessonId}/index.m3u8`; // Construct the URL for the converted video
    res.json({ message: "File uploaded and converted to HLS format successfully!", lessonId, videoUrl });
  });
});

app.listen(8000, () => {
  console.log("Server is running on port 8000");
});