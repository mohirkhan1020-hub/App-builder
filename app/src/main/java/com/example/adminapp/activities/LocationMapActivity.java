package com.example.adminapp.activities;

import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;
import com.example.adminapp.R;

public class LocationMapActivity extends AppCompatActivity {
    private WebView webViewMap;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_location_map);

        webViewMap = findViewById(R.id.webViewMap);
        webViewMap.getSettings().setJavaScriptEnabled(true);
        webViewMap.setWebViewClient(new WebViewClient());
        webViewMap.loadUrl("https://maps.google.com");
    }
}