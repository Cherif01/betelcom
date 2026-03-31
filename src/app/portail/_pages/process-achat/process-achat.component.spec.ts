import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProcessAchatComponent } from './process-achat.component';

describe('ProcessAchatComponent', () => {
  let component: ProcessAchatComponent;
  let fixture: ComponentFixture<ProcessAchatComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProcessAchatComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProcessAchatComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
