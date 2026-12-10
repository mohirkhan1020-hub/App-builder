package com.example.adminapp.activities;

import android.os.Bundle;
import android.widget.Button;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import com.example.adminapp.R;

public class RemoteCameraActivity extends AppCompatActivity {
    private Button btnCapture;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_remote_camera);

        btnCapture = findViewById(R.id.btnCapture);
        btnCapture.setOnClickListener(v -> Toast.makeText(this, "Snapshot requested", Toast.LENGTH_SHORT).show());
    }
}